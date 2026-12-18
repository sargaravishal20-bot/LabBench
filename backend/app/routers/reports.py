from collections import Counter
from datetime import datetime, timedelta, timezone
from io import BytesIO

from fastapi import APIRouter, Depends, Response
from openpyxl import Workbook
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Computer, Issue, Lab, User
from app.schemas import CategoryMetricOut, LabHealthOut, RepeatOffenderOut, ReportSummaryOut
from app.security import require_roles
from app.services import utc_aware

router = APIRouter(prefix="/api/reports", tags=["reports"])


def _compute_summary(db: Session) -> ReportSummaryOut:
    labs = db.scalars(
        select(Lab)
        .options(selectinload(Lab.computers).selectinload(Computer.issues))
        .order_by(Lab.code)
    ).all()

    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    all_pcs: list[Computer] = []
    all_issues: list[Issue] = []
    lab_health: list[LabHealthOut] = []

    for lab in labs:
        pcs = lab.computers
        all_pcs.extend(pcs)
        lab_issues = [iss for pc in pcs for iss in pc.issues]
        all_issues.extend(lab_issues)
        lab_health.append(
            LabHealthOut(
                lab_id=lab.id,
                lab_name=lab.name,
                total=len(pcs),
                working=sum(1 for c in pcs if c.status == "working"),
                in_repair=sum(1 for c in pcs if c.status == "in_repair"),
                at_vendor=sum(1 for c in pcs if c.status == "at_vendor"),
                open_issues=sum(1 for iss in lab_issues if iss.status != "resolved"),
            )
        )

    resolution_hours = []
    for iss in all_issues:
        if iss.resolved_at and iss.created_at:
            delta = (utc_aware(iss.resolved_at) - utc_aware(iss.created_at)).total_seconds() / 3600.0
            resolution_hours.append(max(0.1, delta))
    avg_res = round(sum(resolution_hours) / len(resolution_hours), 1) if resolution_hours else 0.0

    cat_counts = Counter(iss.category for iss in all_issues)
    by_category = [
        CategoryMetricOut(category=cat, count=cnt)
        for cat, cnt in cat_counts.most_common()
    ]

    repeat_offenders: list[RepeatOffenderOut] = []
    total_cost_30d = 0
    for lab in labs:
        for pc in lab.computers:
            recent = [iss for iss in pc.issues if (utc_aware(iss.created_at) or cutoff) >= cutoff]
            pc_cost = sum(iss.parts_cost for iss in recent)
            total_cost_30d += pc_cost
            if len(recent) >= 3:
                repeat_offenders.append(
                    RepeatOffenderOut(
                        asset_code=pc.asset_code,
                        lab_name=lab.name,
                        faults_30d=len(recent),
                        total_parts_cost=pc_cost,
                        current_status=pc.status,
                        recommendation="Consider hardware replacement or PSU/board audit",
                    )
                )

    repeat_offenders.sort(key=lambda r: r.faults_30d, reverse=True)

    return ReportSummaryOut(
        total_pcs=len(all_pcs),
        working_pcs=sum(1 for c in all_pcs if c.status == "working"),
        in_repair_pcs=sum(1 for c in all_pcs if c.status == "in_repair"),
        at_vendor_pcs=sum(1 for c in all_pcs if c.status == "at_vendor"),
        open_tickets=sum(1 for iss in all_issues if iss.status != "resolved"),
        avg_resolution_hours=avg_res,
        total_parts_cost_30d=total_cost_30d,
        labs=lab_health,
        by_category=by_category,
        repeat_offenders=repeat_offenders,
    )


@router.get("/summary", response_model=ReportSummaryOut)
def get_report_summary(db: Session = Depends(get_db)) -> ReportSummaryOut:
    return _compute_summary(db)


@router.get("/export/xlsx")
def export_excel_report(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("assistant", "admin")),
) -> Response:
    summary = _compute_summary(db)
    issues = db.scalars(
        select(Issue)
        .options(selectinload(Issue.computer).selectinload(Computer.lab))
        .order_by(Issue.created_at.desc())
    ).all()

    wb = Workbook()
    ws_summary = wb.active
    ws_summary.title = "Lab Summary"
    ws_summary.append(["Lab Name", "Total PCs", "Working", "In Repair", "At Vendor", "Open Issues"])
    for lab in summary.labs:
        ws_summary.append([lab.lab_name, lab.total, lab.working, lab.in_repair, lab.at_vendor, lab.open_issues])

    ws_issues = wb.create_sheet("Issue Log")
    ws_issues.append(["Ticket ID", "Asset Code", "Lab", "Category", "Title", "Status", "Affected", "Vendor", "Gate Pass", "Parts Cost (INR)", "Created"])
    for iss in issues:
        ws_issues.append([
            iss.id,
            iss.computer.asset_code if iss.computer else "",
            iss.computer.lab.name if iss.computer and iss.computer.lab else "",
            iss.category,
            iss.title,
            iss.status,
            iss.affected_count,
            iss.vendor_name or "-",
            iss.gate_pass_no or "-",
            iss.parts_cost,
            iss.created_at.strftime("%Y-%m-%d %H:%M") if iss.created_at else "",
        ])

    buf = BytesIO()
    wb.save(buf)
    return Response(
        content=buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="labbench-maintenance-report.xlsx"'},
    )


@router.get("/export/pdf")
def export_pdf_report(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("assistant", "admin")),
) -> Response:
    summary = _compute_summary(db)
    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title="LabBench Maintenance Report")
    styles = getSampleStyleSheet()

    elements = [
        Paragraph("LabBench — Monthly Lab Maintenance Report", styles["Title"]),
        Spacer(1, 8),
        Paragraph(
            f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')} | "
            f"Total PCs: {summary.total_pcs} | Working: {summary.working_pcs} | "
            f"At Vendor: {summary.at_vendor_pcs} | Parts Spend (30d): INR {summary.total_parts_cost_30d}",
            styles["Normal"],
        ),
        Spacer(1, 14),
        Paragraph("Lab Breakdown", styles["Heading2"]),
    ]

    lab_rows = [["Lab", "Total", "Working", "In Repair", "At Vendor", "Open Tickets"]]
    for lab in summary.labs:
        lab_rows.append([lab.lab_name, str(lab.total), str(lab.working), str(lab.in_repair), str(lab.at_vendor), str(lab.open_issues)])

    lab_table = Table(lab_rows, hAlign="LEFT")
    lab_table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1F2937")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("PADDING", (0, 0), (-1, -1), 6),
        ])
    )
    elements.append(lab_table)
    elements.append(Spacer(1, 16))
    elements.append(Paragraph("Replacement Review (3+ Faults in 30 Days)", styles["Heading2"]))

    if summary.repeat_offenders:
        rep_rows = [["Asset Code", "Lab", "Faults (30d)", "Parts INR", "Status"]]
        for item in summary.repeat_offenders:
            rep_rows.append([item.asset_code, item.lab_name, str(item.faults_30d), str(item.total_parts_cost), item.current_status])
        rep_table = Table(rep_rows, hAlign="LEFT")
        rep_table.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#7F1D1D")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("PADDING", (0, 0), (-1, -1), 6),
            ])
        )
        elements.append(rep_table)
    else:
        elements.append(Paragraph("No repeat-offender hardware flagged in the last 30 days.", styles["Normal"]))

    doc.build(elements)
    return Response(
        content=buf.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="labbench-maintenance-report.pdf"'},
    )
