from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(180), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(30), nullable=False, default="student")
    department: Mapped[str] = mapped_column(String(80), nullable=False, default="CSE")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Lab(Base):
    __tablename__ = "labs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(30), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    block: Mapped[str] = mapped_column(String(80), nullable=False)
    incharge_name: Mapped[str] = mapped_column(String(120), nullable=False)
    software_profile: Mapped[str] = mapped_column(String(240), nullable=False)
    hardware_specs: Mapped[str] = mapped_column(String(240), nullable=False)

    computers: Mapped[list["Computer"]] = relationship(
        back_populates="lab", cascade="all, delete-orphan", order_by="Computer.seat_no"
    )


class Computer(Base):
    __tablename__ = "computers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    lab_id: Mapped[int] = mapped_column(ForeignKey("labs.id", ondelete="CASCADE"), nullable=False)
    asset_code: Mapped[str] = mapped_column(String(40), unique=True, index=True, nullable=False)
    row_label: Mapped[str] = mapped_column(String(80), nullable=False)
    seat_no: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="working")
    specs_override: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    lab: Mapped["Lab"] = relationship(back_populates="computers")
    issues: Mapped[list["Issue"]] = relationship(
        back_populates="computer", cascade="all, delete-orphan", order_by="desc(Issue.created_at)"
    )


class Issue(Base):
    __tablename__ = "issues"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    computer_id: Mapped[int] = mapped_column(ForeignKey("computers.id", ondelete="CASCADE"), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    reported_by: Mapped[str] = mapped_column(String(120), nullable=False)
    assigned_to_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="open")
    affected_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    vendor_name: Mapped[str | None] = mapped_column(String(140), nullable=True)
    gate_pass_no: Mapped[str | None] = mapped_column(String(60), nullable=True)
    sent_to_vendor_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expected_return_date: Mapped[str | None] = mapped_column(String(40), nullable=True)
    parts_cost: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    parts_note: Mapped[str | None] = mapped_column(String(200), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    computer: Mapped["Computer"] = relationship(back_populates="issues")
    assigned_to: Mapped["User | None"] = relationship(foreign_keys=[assigned_to_id])
    events: Mapped[list["IssueEvent"]] = relationship(
        back_populates="issue", cascade="all, delete-orphan", order_by="desc(IssueEvent.created_at)"
    )


class IssueEvent(Base):
    __tablename__ = "issue_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    issue_id: Mapped[int] = mapped_column(ForeignKey("issues.id", ondelete="CASCADE"), nullable=False)
    actor_name: Mapped[str] = mapped_column(String(120), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(30), nullable=False)
    event_type: Mapped[str] = mapped_column(String(40), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    issue: Mapped["Issue"] = relationship(back_populates="events")
