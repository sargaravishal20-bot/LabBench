from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Computer, Issue, Lab, User
from app.schemas import LabBoardOut, LabCreate, LabOut
from app.security import require_roles
from app.services import serialize_computer_board

router = APIRouter(prefix="/api/labs", tags=["labs"])


@router.get("", response_model=list[LabOut])
def list_labs(db: Session = Depends(get_db)) -> list[LabOut]:
    labs = db.scalars(select(Lab).order_by(Lab.code)).all()
    return [LabOut.model_validate(lab) for lab in labs]


@router.post("", response_model=LabOut, status_code=status.HTTP_201_CREATED)
def create_lab(
    payload: LabCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("admin")),
) -> LabOut:
    existing = db.scalar(select(Lab).where(Lab.code == payload.code.upper().strip()))
    if existing:
        raise HTTPException(status_code=409, detail="Lab code already exists")
    lab = Lab(
        code=payload.code.upper().strip(),
        name=payload.name.strip(),
        block=payload.block.strip(),
        incharge_name=payload.incharge_name.strip(),
        software_profile=payload.software_profile.strip(),
        hardware_specs=payload.hardware_specs.strip(),
    )
    db.add(lab)
    db.commit()
    db.refresh(lab)
    return LabOut.model_validate(lab)


@router.get("/{lab_id}/board", response_model=LabBoardOut)
def get_lab_board(lab_id: int, db: Session = Depends(get_db)) -> LabBoardOut:
    lab = db.scalar(
        select(Lab)
        .where(Lab.id == lab_id)
        .options(
            selectinload(Lab.computers)
            .selectinload(Computer.issues)
            .selectinload(Issue.events),
            selectinload(Lab.computers)
            .selectinload(Computer.issues)
            .selectinload(Issue.computer)
            .selectinload(Computer.lab),
        )
    )
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")

    pcs = [serialize_computer_board(pc) for pc in sorted(lab.computers, key=lambda c: c.seat_no)]
    counts = {
        "total": len(pcs),
        "working": sum(1 for c in pcs if c.status == "working"),
        "in_repair": sum(1 for c in pcs if c.status == "in_repair"),
        "at_vendor": sum(1 for c in pcs if c.status == "at_vendor"),
        "retired": sum(1 for c in pcs if c.status == "retired"),
        "repeat_alerts": sum(1 for c in pcs if c.repeat_alert),
    }
    return LabBoardOut(lab=LabOut.model_validate(lab), counts=counts, computers=pcs)
