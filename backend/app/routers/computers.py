from io import BytesIO

import qrcode
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.database import get_db
from app.models import Computer, Issue, Lab, User
from app.schemas import ComputerBoardOut, ComputerCreate
from app.security import require_roles
from app.services import serialize_computer_board

router = APIRouter(prefix="/api/computers", tags=["computers"])


@router.get("/{asset_code}", response_model=ComputerBoardOut)
def get_computer_by_code(asset_code: str, db: Session = Depends(get_db)) -> ComputerBoardOut:
    pc = db.scalar(
        select(Computer)
        .where(Computer.asset_code == asset_code.upper().strip())
        .options(
            selectinload(Computer.issues).selectinload(Issue.events),
            selectinload(Computer.issues).selectinload(Issue.computer).selectinload(Computer.lab),
        )
    )
    if not pc:
        raise HTTPException(status_code=404, detail="Computer not found")
    return serialize_computer_board(pc)


@router.post("", response_model=ComputerBoardOut, status_code=status.HTTP_201_CREATED)
def create_computer(
    payload: ComputerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("assistant", "admin")),
) -> ComputerBoardOut:
    lab = db.get(Lab, payload.lab_id)
    if not lab:
        raise HTTPException(status_code=404, detail="Lab not found")

    code = payload.asset_code.upper().strip()
    if db.scalar(select(Computer).where(Computer.asset_code == code)):
        raise HTTPException(status_code=409, detail="Asset code already exists")

    pc = Computer(
        lab_id=lab.id,
        asset_code=code,
        row_label=payload.row_label.strip(),
        seat_no=payload.seat_no,
        status="working",
        specs_override=payload.specs_override,
    )
    db.add(pc)
    db.commit()
    db.refresh(pc)
    return serialize_computer_board(pc)


@router.get("/{asset_code}/qr")
def get_computer_qr_png(asset_code: str, db: Session = Depends(get_db)) -> Response:
    code = asset_code.upper().strip()
    pc = db.scalar(select(Computer).where(Computer.asset_code == code))
    if not pc:
        raise HTTPException(status_code=404, detail="Computer not found")

    report_url = f"{settings.public_app_url.rstrip('/')}/?report={code}"
    qr = qrcode.QRCode(version=2, box_size=8, border=2)
    qr.add_data(report_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = BytesIO()
    img.save(buf, format="PNG")

    return Response(
        content=buf.getvalue(),
        media_type="image/png",
        headers={"Content-Disposition": f'inline; filename="{code}-qr.png"'},
    )
