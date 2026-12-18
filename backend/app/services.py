from datetime import datetime, timedelta, timezone

from app.models import Computer, Issue
from app.schemas import ComputerBoardOut, IssueEventOut, IssueSummaryOut


def utc_aware(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def serialize_issue(issue: Issue) -> IssueSummaryOut:
    """Convert an Issue ORM object into an API summary with computed vendor days."""
    days_out: int | None = None
    sent_at = utc_aware(issue.sent_to_vendor_at)
    if issue.status == "at_vendor" and sent_at is not None:
        days_out = max(0, (datetime.now(timezone.utc) - sent_at).days)

    asset_code = issue.computer.asset_code if issue.computer else ""
    lab_name = issue.computer.lab.name if issue.computer and issue.computer.lab else ""

    sorted_events = sorted(issue.events, key=lambda ev: utc_aware(ev.created_at) or datetime.min.replace(tzinfo=timezone.utc), reverse=True)
    return IssueSummaryOut(
        id=issue.id,
        computer_id=issue.computer_id,
        asset_code=asset_code,
        lab_name=lab_name,
        category=issue.category,
        title=issue.title,
        description=issue.description,
        reported_by=issue.reported_by,
        status=issue.status,
        affected_count=issue.affected_count,
        vendor_name=issue.vendor_name,
        gate_pass_no=issue.gate_pass_no,
        sent_to_vendor_at=issue.sent_to_vendor_at,
        expected_return_date=issue.expected_return_date,
        days_at_vendor=days_out,
        parts_cost=issue.parts_cost,
        parts_note=issue.parts_note,
        created_at=issue.created_at,
        updated_at=issue.updated_at,
        resolved_at=issue.resolved_at,
        events=[IssueEventOut.model_validate(ev) for ev in sorted_events],
    )


def serialize_computer_board(pc: Computer) -> ComputerBoardOut:
    """Build floor-plan card payload with 30-day fault count and active ticket."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    faults_30d = sum(
        1 for iss in pc.issues if (utc_aware(iss.created_at) or cutoff) >= cutoff
    )
    active = next((iss for iss in pc.issues if iss.status != "resolved"), None)

    all_events = []
    for iss in pc.issues[:4]:
        all_events.extend(iss.events)
    all_events.sort(
        key=lambda ev: utc_aware(ev.created_at) or datetime.min.replace(tzinfo=timezone.utc),
        reverse=True,
    )

    return ComputerBoardOut(
        id=pc.id,
        lab_id=pc.lab_id,
        asset_code=pc.asset_code,
        row_label=pc.row_label,
        seat_no=pc.seat_no,
        status=pc.status,
        specs_override=pc.specs_override,
        faults_30d=faults_30d,
        repeat_alert=faults_30d >= 3,
        active_issue=serialize_issue(active) if active else None,
        recent_events=[IssueEventOut.model_validate(ev) for ev in all_events[:10]],
    )
