from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Computer, Issue, IssueEvent, Lab, User
from app.security import hash_password


def ensure_seed_data(db: Session) -> None:
    """Populate realistic college lab data once on an empty database."""
    if db.scalar(select(User.id).limit(1)) is not None:
        return

    now = datetime.now(timezone.utc)

    admin = User(
        name="Dr. S. Kulkarni (HOD)",
        email="hod@college.edu",
        password_hash=hash_password("admin123"),
        role="admin",
        department="CSE",
    )
    assistant = User(
        name="R. Verma",
        email="assistant@college.edu",
        password_hash=hash_password("staff123"),
        role="assistant",
        department="CSE",
    )
    student = User(
        name="Aarav Sharma (23CSE047)",
        email="student@college.edu",
        password_hash=hash_password("student123"),
        role="student",
        department="CSE",
    )
    db.add_all([admin, assistant, student])
    db.flush()

    lab2 = Lab(
        code="LAB-02",
        name="Lab 02 — Programming",
        block="CS Block • 2nd Floor",
        incharge_name="R. Verma",
        software_profile="Ubuntu 24.04 LTS • Python 3.12 • VS Code • GCC 13 • MySQL 8",
        hardware_specs="Intel i5-12400 • 16GB DDR4 • 512GB NVMe • 22\" IPS",
    )
    lab4 = Lab(
        code="LAB-04",
        name="Lab 04 — Networking",
        block="CS Block • 3rd Floor",
        incharge_name="M. Nair",
        software_profile="Windows 11 Pro • Cisco Packet Tracer 8.2 • Wireshark • VirtualBox",
        hardware_specs="Intel i7-12700 • 32GB DDR4 • 1TB NVMe • Dual NIC",
    )
    lab1 = Lab(
        code="LAB-01",
        name="Lab 01 — First Year Basics",
        block="Academic Block B • Ground Floor",
        incharge_name="R. Verma",
        software_profile="Windows 11 • Turbo C++ • Python 3.11 • LibreOffice",
        hardware_specs="Intel i3-12100 • 8GB DDR4 • 256GB SSD",
    )
    db.add_all([lab2, lab4, lab1])
    db.flush()

    lab2_pcs = [
        ("LAB2-PC01", "Row A (Window Side)", 1, "working"),
        ("LAB2-PC02", "Row A (Window Side)", 2, "working"),
        ("LAB2-PC03", "Row A (Window Side)", 3, "in_repair"),
        ("LAB2-PC04", "Row A (Window Side)", 4, "working"),
        ("LAB2-PC05", "Row B (Center Bench)", 5, "working"),
        ("LAB2-PC06", "Row B (Center Bench)", 6, "at_vendor"),
        ("LAB2-PC07", "Row B (Center Bench)", 7, "working"),
        ("LAB2-PC08", "Row B (Center Bench)", 8, "in_repair"),
    ]
    lab4_pcs = [
        ("LAB4-PC01", "Row A (Rack Bench)", 1, "working"),
        ("LAB4-PC02", "Row A (Rack Bench)", 2, "at_vendor"),
        ("LAB4-PC03", "Row A (Rack Bench)", 3, "working"),
        ("LAB4-PC04", "Row A (Rack Bench)", 4, "working"),
        ("LAB4-PC05", "Row B (Switch Side)", 5, "working"),
        ("LAB4-PC06", "Row B (Switch Side)", 6, "working"),
    ]
    lab1_pcs = [
        ("LAB1-PC01", "Row A", 1, "working"),
        ("LAB1-PC02", "Row A", 2, "working"),
        ("LAB1-PC03", "Row A", 3, "working"),
        ("LAB1-PC04", "Row A", 4, "in_repair"),
    ]

    pc_map: dict[str, Computer] = {}
    for lab_obj, rows in [(lab2, lab2_pcs), (lab4, lab4_pcs), (lab1, lab1_pcs)]:
        for code, row_label, seat_no, status in rows:
            pc = Computer(lab_id=lab_obj.id, asset_code=code, row_label=row_label, seat_no=seat_no, status=status)
            db.add(pc)
            pc_map[code] = pc
    db.flush()

    # Active vendor issue on LAB2-PC06 + 3 historical resolved issues in last 25 days (triggers Repeat Offender >= 3)
    for days_ago, cat, title, cost, parts in [
        (24, "Hardware / Power", "Random reboot during compilation", 0, "Cleaned CPU heatsink & reseated RAM"),
        (17, "Hardware / Power", "No display on cold boot", 650, "Replaced CMOS battery & VGA cable"),
        (11, "Hardware / Power", "Burning smell near power socket", 1400, "Swapped spare 450W SMPS"),
    ]:
        past_issue = Issue(
            computer_id=pc_map["LAB2-PC06"].id,
            category=cat,
            title=title,
            description=f"{title}. Observed during afternoon practical batch.",
            reported_by="23CSE031 — Sneha",
            assigned_to_id=assistant.id,
            status="resolved",
            affected_count=2,
            parts_cost=cost,
            parts_note=parts,
            created_at=now - timedelta(days=days_ago),
            updated_at=now - timedelta(days=days_ago - 1),
            resolved_at=now - timedelta(days=days_ago - 1),
        )
        db.add(past_issue)
        db.flush()
        db.add_all([
            IssueEvent(
                issue_id=past_issue.id,
                actor_name="23CSE031 — Sneha",
                actor_role="student",
                event_type="reported",
                message=title,
                created_at=now - timedelta(days=days_ago),
            ),
            IssueEvent(
                issue_id=past_issue.id,
                actor_name="R. Verma",
                actor_role="assistant",
                event_type="resolved",
                message=f"Fixed: {parts}",
                created_at=now - timedelta(days=days_ago - 1),
            ),
        ])

    pc06_active = Issue(
        computer_id=pc_map["LAB2-PC06"].id,
        category="Hardware / Power",
        title="Shuts down under VS Code build — sent for board check",
        description="PC shuts off within 3 minutes of power on. Bench PSU swap did not stabilize voltage rail.",
        reported_by="23CSE047 — Aarav",
        assigned_to_id=assistant.id,
        status="at_vendor",
        affected_count=5,
        vendor_name="Shakti IT Care",
        gate_pass_no="GP-2026-118",
        sent_to_vendor_at=now - timedelta(days=5),
        expected_return_date=(now + timedelta(days=2)).strftime("%Y-%m-%d"),
        created_at=now - timedelta(days=6),
        updated_at=now - timedelta(days=5),
    )
    db.add(pc06_active)
    db.flush()
    db.add_all([
        IssueEvent(
            issue_id=pc06_active.id,
            actor_name="23CSE047 — Aarav",
            actor_role="student",
            event_type="reported",
            message="Shuts down under VS Code build.",
            created_at=now - timedelta(days=6),
        ),
        IssueEvent(
            issue_id=pc06_active.id,
            actor_name="R. Verma",
            actor_role="assistant",
            event_type="vendor_handoff",
            message="Sent to Shakti IT Care (Gate Pass GP-2026-118) for motherboard VRM diagnostics.",
            created_at=now - timedelta(days=5),
        ),
    ])

    # Open in-lab issues
    pc03_issue = Issue(
        computer_id=pc_map["LAB2-PC03"].id,
        category="Network / LAN",
        title="LAN link keeps dropping every 5 minutes",
        description="RJ45 port blinks orange and disconnects during git push / lab exam.",
        reported_by="23CSE019 — Kabir",
        assigned_to_id=assistant.id,
        status="in_progress",
        affected_count=4,
        created_at=now - timedelta(hours=5),
        updated_at=now - timedelta(hours=3),
    )
    pc08_issue = Issue(
        computer_id=pc_map["LAB2-PC08"].id,
        category="OS / Software",
        title="Dual-boot GRUB missing — boots straight to BIOS",
        description="Ubuntu entry vanished after Windows update.",
        reported_by="23CSE088 — Meera",
        assigned_to_id=assistant.id,
        status="assigned",
        affected_count=2,
        created_at=now - timedelta(hours=14),
        updated_at=now - timedelta(hours=2),
    )
    lab4_vendor_issue = Issue(
        computer_id=pc_map["LAB4-PC02"].id,
        category="Hardware / Power",
        title="NVMe SSD SMART failure under warranty",
        description="Dell pre-boot diagnostics threw Error 2000-0151 on primary NVMe drive.",
        reported_by="M. Nair",
        assigned_to_id=assistant.id,
        status="at_vendor",
        affected_count=3,
        vendor_name="Dell Authorized Service",
        gate_pass_no="GP-2026-124",
        sent_to_vendor_at=now - timedelta(days=2),
        expected_return_date=(now + timedelta(days=4)).strftime("%Y-%m-%d"),
        created_at=now - timedelta(days=3),
        updated_at=now - timedelta(days=2),
    )
    lab1_issue = Issue(
        computer_id=pc_map["LAB1-PC04"].id,
        category="Keyboard / Mouse",
        title="Spacebar & Enter keys stuck",
        description="Membrane keyboard keys not registering.",
        reported_by="24CSE104 — Rohan",
        status="open",
        affected_count=1,
        created_at=now - timedelta(hours=2),
        updated_at=now - timedelta(hours=2),
    )
    db.add_all([pc03_issue, pc08_issue, lab4_vendor_issue, lab1_issue])
    db.flush()

    db.add_all([
        IssueEvent(
            issue_id=pc03_issue.id,
            actor_name="23CSE019 — Kabir",
            actor_role="student",
            event_type="reported",
            message="Ethernet link keeps disconnecting.",
            created_at=now - timedelta(hours=5),
        ),
        IssueEvent(
            issue_id=pc03_issue.id,
            actor_name="R. Verma",
            actor_role="assistant",
            event_type="status_change",
            message="Checking wall RJ45 jack and patch cable.",
            created_at=now - timedelta(hours=3),
        ),
        IssueEvent(
            issue_id=pc08_issue.id,
            actor_name="23CSE088 — Meera",
            actor_role="student",
            event_type="reported",
            message="Boots straight to BIOS menu.",
            created_at=now - timedelta(hours=14),
        ),
        IssueEvent(
            issue_id=lab4_vendor_issue.id,
            actor_name="M. Nair",
            actor_role="assistant",
            event_type="vendor_handoff",
            message="Logged warranty replacement with Dell Authorized Service (GP-2026-124).",
            created_at=now - timedelta(days=2),
        ),
        IssueEvent(
            issue_id=lab1_issue.id,
            actor_name="24CSE104 — Rohan",
            actor_role="student",
            event_type="reported",
            message="Spacebar & Enter keys stuck.",
            created_at=now - timedelta(hours=2),
        ),
    ])

    # Add two more repeat faults on LAB4-PC02 so dashboard shows realistic trends
    for days_ago, title in [
        (22, "Packet Tracer freezes during topology sim"),
        (12, "Blue screen KERNEL_DATA_INPAGE_ERROR"),
    ]:
        old = Issue(
            computer_id=pc_map["LAB4-PC02"].id,
            category="OS / Software",
            title=title,
            description=title,
            reported_by="23CSE055 — Dia",
            assigned_to_id=assistant.id,
            status="resolved",
            affected_count=1,
            parts_cost=0,
            parts_note="Ran chkdsk & updated BIOS",
            created_at=now - timedelta(days=days_ago),
            updated_at=now - timedelta(days=days_ago - 1),
            resolved_at=now - timedelta(days=days_ago - 1),
        )
        db.add(old)
        db.flush()
        db.add(
            IssueEvent(
                issue_id=old.id,
                actor_name="M. Nair",
                actor_role="assistant",
                event_type="resolved",
                message="Ran chkdsk & updated BIOS",
                created_at=now - timedelta(days=days_ago - 1),
            )
        )

    db.commit()
