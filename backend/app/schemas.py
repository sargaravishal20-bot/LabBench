from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

PcStatus = Literal["working", "in_repair", "at_vendor", "retired"]
IssueStatus = Literal["open", "assigned", "in_progress", "at_vendor", "resolved", "reopened"]
IssueCategory = Literal["Hardware / Power", "Network / LAN", "OS / Software", "Keyboard / Mouse"]


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=4)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: str
    department: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class IssueEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_name: str
    actor_role: str
    event_type: str
    message: str
    created_at: datetime


class IssueSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    computer_id: int
    asset_code: str = ""
    lab_name: str = ""
    category: str
    title: str
    description: str
    reported_by: str
    status: str
    affected_count: int
    vendor_name: str | None = None
    gate_pass_no: str | None = None
    sent_to_vendor_at: datetime | None = None
    expected_return_date: str | None = None
    days_at_vendor: int | None = None
    parts_cost: int
    parts_note: str | None = None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None = None
    events: list[IssueEventOut] = []


class ComputerBoardOut(BaseModel):
    id: int
    lab_id: int
    asset_code: str
    row_label: str
    seat_no: int
    status: str
    specs_override: str | None = None
    faults_30d: int
    repeat_alert: bool
    active_issue: IssueSummaryOut | None = None
    recent_events: list[IssueEventOut] = []


class LabOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    block: str
    incharge_name: str
    software_profile: str
    hardware_specs: str


class LabBoardOut(BaseModel):
    lab: LabOut
    counts: dict[str, int]
    computers: list[ComputerBoardOut]


class LabCreate(BaseModel):
    code: str = Field(min_length=2, max_length=30)
    name: str = Field(min_length=2, max_length=120)
    block: str = Field(min_length=2, max_length=80)
    incharge_name: str = Field(min_length=2, max_length=120)
    software_profile: str = Field(min_length=2, max_length=240)
    hardware_specs: str = Field(min_length=2, max_length=240)


class ComputerCreate(BaseModel):
    lab_id: int
    asset_code: str = Field(min_length=3, max_length=40)
    row_label: str = Field(min_length=2, max_length=80)
    seat_no: int = Field(ge=1, le=200)
    specs_override: str | None = None


class QrReportCreate(BaseModel):
    asset_code: str = Field(min_length=3, max_length=40)
    category: IssueCategory
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(min_length=3, max_length=1500)
    reported_by: str = Field(min_length=2, max_length=120)
    confirm_duplicate: bool = False


class IssueCreateResponse(BaseModel):
    duplicate_detected: bool
    message: str
    issue: IssueSummaryOut


class IssueStatusUpdate(BaseModel):
    status: IssueStatus
    note: str = Field(default="", max_length=500)
    vendor_name: str | None = Field(default=None, max_length=140)
    gate_pass_no: str | None = Field(default=None, max_length=60)
    expected_return_date: str | None = Field(default=None, max_length=40)
    parts_cost: int = Field(default=0, ge=0)
    parts_note: str | None = Field(default=None, max_length=200)
    pc_status: PcStatus | None = None


class IssueNoteCreate(BaseModel):
    message: str = Field(min_length=2, max_length=500)


class RepeatOffenderOut(BaseModel):
    asset_code: str
    lab_name: str
    faults_30d: int
    total_parts_cost: int
    current_status: str
    recommendation: str


class CategoryMetricOut(BaseModel):
    category: str
    count: int


class LabHealthOut(BaseModel):
    lab_id: int
    lab_name: str
    total: int
    working: int
    in_repair: int
    at_vendor: int
    open_issues: int


class ReportSummaryOut(BaseModel):
    total_pcs: int
    working_pcs: int
    in_repair_pcs: int
    at_vendor_pcs: int
    open_tickets: int
    avg_resolution_hours: float
    total_parts_cost_30d: int
    labs: list[LabHealthOut]
    by_category: list[CategoryMetricOut]
    repeat_offenders: list[RepeatOffenderOut]
