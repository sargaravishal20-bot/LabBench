from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Computer, Issue, IssueEvent, User
from app.schemas import (
    IssueCreateResponse,
    IssueNoteCreate,
    IssueStatusUpdate,
    IssueSummaryOut,
    QrReportCreate,
)
from app.security import require_roles
from app.services import serialize_issue

router = APIRouter(prefix="/api/issues", tags=["issues"])


def _load_issue(db: Session, issue_id: int) -> Issue:
    issue = db.scalar(
        select(Issue)
        .where(Issue.id == issue_id)
        .options(
            selectinload(Issue.events),
            selectinload(Issue.computer).selectinload(Computer.lab),
        )
    )
    if not issue:
        raise HTTPException(status_code=404, detail="Issue not found")
    return issue


@router.get("", response_model=list[IssueSummaryOut])
def list_issues(
    status_filter: str | None = Query(default=None, alias="status"),
    lab_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[IssueSummaryOut]:
    stmt = (
        select(Issue)
        .join(Computer)
        .options(
            selectinload(Issue.events),
            selectinload(Issue.computer).selectinload(Computer.lab),
        )
        .order_by(Issue.updated_at.desc())
    )
    if status_filter:
        stmt = stmt.where(Issue.status == status_filter)
    if lab_id is not None:
        stmt = stmt.where(Computer.lab_id == lab_id)
    issues = db.scalars(stmt).all()
    return [serialize_issue(iss) for iss in issues]


@router.post("/qr-report", response_model=IssueCreateResponse, status_code=status.HTTP_201_CREATED)
def qr_report_issue(payload: QrReportCreate, db: Session = Depends(get_db)) -> IssueCreateResponse:
    """Quick QR/student fault report with built-in Duplicate Issue Guard."""
    code = payload.asset_code.upper().strip()
    pc = db.scalar(select(Computer).where(Computer.asset_code == code))
    if not pc:
        raise HTTPException(status_code=404, detail=f"PC {code} not found")

    existing_open = db.scalar(
        select(Issue)
        .where(
            Issue.computer_id == pc.id,
            Issue.status != "resolved",
        )
        .options(
            selectinload(Issue.events),
            selectinload(Issue.computer).selectinload(Computer.lab),
        )
        .order_by(Issue.created_at.desc())
    )

    if existing_open and not payload.confirm_duplicate:
        existing_open.affected_count += 1
        db.add(
            IssueEvent(
                issue_id=existing_open.id,
                actor_name=payload.reported_by.strip(),
                actor_role="student",
                event_type="upvoted",
                message=f"Confirmed existing issue (+1): {payload.title.strip()}",
            )
        )
        db.commit()
        refreshed = _load_issue(db, existing_open.id)
        return IssueCreateResponse(
            duplicate_detected=True,
            message=f"Open ticket already exists for {code}; added +1 affected report instead of creating a duplicate.",
            issue=serialize_issue(refreshed),
        )

    issue = Issue(
        computer_id=pc.id,
        category=payload.category,
        title=payload.title.strip(),
        description=payload.description.strip(),
        reported_by=payload.reported_by.strip(),
        status="open",
        affected_count=1,
    )
    db.add(issue)
    db.flush()

    # Keep minor keyboard/mouse issues usable unless assistant puts PC into repair
    if payload.category in ("Hardware / Power", "Network / LAN") and pc.status == "working":
        pc.status = "in_repair"

    db.add(
        IssueEvent(
            issue_id=issue.id,
            actor_name=payload.reported_by.strip(),
            actor_role="student",
            event_type="reported",
            message=f"[{payload.category}] {payload.description.strip()}",
        )
    )
    db.commit()
    created = _load_issue(db, issue.id)
    return IssueCreateResponse(
        duplicate_detected=False,
        message=f"Ticket #{created.id} logged for {code}.",
        issue=serialize_issue(created),
    )


@router.post("/{issue_id}/upvote", response_model=IssueSummaryOut)
def upvote_issue(
    issue_id: int,
    actor: str = Query(default="Student (+1)", min_length=2, max_length=120),
    db: Session = Depends(get_db),
) -> IssueSummaryOut:
    issue = _load_issue(db, issue_id)
    if issue.status == "resolved":
        raise HTTPException(status_code=400, detail="Cannot upvote a resolved ticket")
    issue.affected_count += 1
    db.add(
        IssueEvent(
            issue_id=issue.id,
            actor_name=actor.strip(),
            actor_role="student",
            event_type="upvoted",
            message="Confirmed same fault is still active (+1).",
        )
    )
    db.commit()
    return serialize_issue(_load_issue(db, issue.id))


@router.patch("/{issue_id}/status", response_model=IssueSummaryOut)
def update_issue_status(
    issue_id: int,
    payload: IssueStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("assistant", "admin")),
) -> IssueSummaryOut:
    issue = _load_issue(db, issue_id)
    pc = issue.computer
    now = datetime.now(timezone.utc)

    issue.status = payload.status
    issue.assigned_to_id = current_user.id

    if payload.parts_cost > 0:
        issue.parts_cost += payload.parts_cost
    if payload.parts_note:
        issue.parts_note = payload.parts_note.strip()

    event_type = "status_change"
    if payload.status == "at_vendor":
        if not payload.vendor_name or not payload.gate_pass_no:
            raise HTTPException(
                status_code=400,
                detail="vendor_name and gate_pass_no are required when sending a PC to an external vendor",
            )
        issue.vendor_name = payload.vendor_name.strip()
        issue.gate_pass_no = payload.gate_pass_no.strip()
        issue.expected_return_date = payload.expected_return_date
        if issue.sent_to_vendor_at is None:
            issue.sent_to_vendor_at = now
        pc.status = payload.pc_status or "at_vendor"
        event_type = "vendor_handoff"
        msg = f"Sent to {issue.vendor_name} (Gate Pass {issue.gate_pass_no})."
        if payload.note:
            msg = f"{msg} {payload.note.strip()}"
    elif payload.status == "resolved":
        issue.resolved_at = now
        pc.status = payload.pc_status or "working"
        event_type = "resolved"
        msg = payload.note.strip() or "Verified on lab bench and marked resolved."
        if payload.parts_note:
            msg = f"{msg} Parts: {payload.parts_note.strip()}"
    else:
        issue.resolved_at = None
        if payload.pc_status:
            pc.status = payload.pc_status
        elif payload.status in ("assigned", "in_progress", "reopened"):
            pc.status = "in_repair"
        msg = payload.note.strip() or f"Moved ticket to {payload.status.replace('_', ' ')}."

    db.add(
        IssueEvent(
            issue_id=issue.id,
            actor_name=current_user.name,
            actor_role=current_user.role,
            event_type=event_type,
            message=msg,
        )
    )
    db.commit()
    return serialize_issue(_load_issue(db, issue.id))


@router.post("/{issue_id}/notes", response_model=IssueSummaryOut)
def add_issue_note(
    issue_id: int,
    payload: IssueNoteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("assistant", "admin")),
) -> IssueSummaryOut:
    issue = _load_issue(db, issue_id)
    db.add(
        IssueEvent(
            issue_id=issue.id,
            actor_name=current_user.name,
            actor_role=current_user.role,
            event_type="note",
            message=payload.message.strip(),
        )
    )
    db.commit()
    return serialize_issue(_load_issue(db, issue.id))
