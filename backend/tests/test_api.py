import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.seed import ensure_seed_data


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_labbench.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    with TestingSession() as session:
        ensure_seed_data(session)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def _login(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health_and_seeded_board(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}

    labs_res = client.get("/api/labs")
    assert labs_res.status_code == 200
    labs = labs_res.json()
    assert len(labs) == 3

    lab2 = next(l for l in labs if l["code"] == "LAB-02")
    board_res = client.get(f"/api/labs/{lab2['id']}/board")
    assert board_res.status_code == 200
    board = board_res.json()
    assert board["counts"]["total"] == 8
    pc06 = next(c for c in board["computers"] if c["asset_code"] == "LAB2-PC06")
    assert pc06["status"] == "at_vendor"
    assert pc06["repeat_alert"] is True
    assert pc06["active_issue"]["gate_pass_no"] == "GP-2026-118"


def test_qr_report_and_duplicate_guard(client: TestClient):
    # Reporting on healthy LAB2-PC01 creates a new ticket
    create_res = client.post(
        "/api/issues/qr-report",
        json={
            "asset_code": "LAB2-PC01",
            "category": "Network / LAN",
            "title": "No internet on port 1",
            "description": "Switch link light is off.",
            "reported_by": "23CSE099 — Karan",
        },
    )
    assert create_res.status_code == 201
    data = create_res.json()
    assert data["duplicate_detected"] is False
    assert data["issue"]["affected_count"] == 1

    # Second student reporting on LAB2-PC01 hits duplicate guard (+1 instead of duplicate)
    dup_res = client.post(
        "/api/issues/qr-report",
        json={
            "asset_code": "LAB2-PC01",
            "category": "Network / LAN",
            "title": "LAN down",
            "description": "Cannot push code",
            "reported_by": "23CSE102 — Priya",
        },
    )
    assert dup_res.status_code == 201
    dup_data = dup_res.json()
    assert dup_data["duplicate_detected"] is True
    assert dup_data["issue"]["id"] == data["issue"]["id"]
    assert dup_data["issue"]["affected_count"] == 2


def test_role_guard_vendor_handoff_and_resolve(client: TestClient):
    student_token = _login(client, "student@college.edu", "student123")
    staff_token = _login(client, "assistant@college.edu", "staff123")

    # Get open issue on LAB2-PC03
    pc03 = client.get("/api/computers/LAB2-PC03").json()
    issue_id = pc03["active_issue"]["id"]

    # Student cannot change issue status
    forbidden = client.patch(
        f"/api/issues/{issue_id}/status",
        headers={"Authorization": f"Bearer {student_token}"},
        json={"status": "resolved"},
    )
    assert forbidden.status_code == 403

    # Vendor handoff requires gate pass
    missing_gp = client.patch(
        f"/api/issues/{issue_id}/status",
        headers={"Authorization": f"Bearer {staff_token}"},
        json={"status": "at_vendor", "vendor_name": "Shakti IT"},
    )
    assert missing_gp.status_code == 400

    # Valid vendor handoff
    vendor_res = client.patch(
        f"/api/issues/{issue_id}/status",
        headers={"Authorization": f"Bearer {staff_token}"},
        json={
            "status": "at_vendor",
            "vendor_name": "Shakti IT",
            "gate_pass_no": "GP-2026-200",
            "expected_return_date": "2026-12-22",
            "note": "Motherboard NIC check",
        },
    )
    assert vendor_res.status_code == 200
    assert vendor_res.json()["status"] == "at_vendor"
    assert vendor_res.json()["days_at_vendor"] == 0

    # Resolve ticket -> restores PC to working and records parts cost
    resolved_res = client.patch(
        f"/api/issues/{issue_id}/status",
        headers={"Authorization": f"Bearer {staff_token}"},
        json={
            "status": "resolved",
            "parts_cost": 450,
            "parts_note": "Replaced PCIe Gigabit NIC",
            "note": "Tested 1Gbps link.",
        },
    )
    assert resolved_res.status_code == 200
    assert resolved_res.json()["status"] == "resolved"
    assert resolved_res.json()["parts_cost"] == 450

    pc03_after = client.get("/api/computers/LAB2-PC03").json()
    assert pc03_after["status"] == "working"


def test_qr_png_and_reports_exports(client: TestClient):
    qr_res = client.get("/api/computers/LAB2-PC06/qr")
    assert qr_res.status_code == 200
    assert qr_res.headers["content-type"] == "image/png"
    assert qr_res.content[:8] == b"\x89PNG\r\n\x1a\n"

    summary_res = client.get("/api/reports/summary")
    assert summary_res.status_code == 200
    summary = summary_res.json()
    assert summary["total_pcs"] == 18
    assert any(r["asset_code"] == "LAB2-PC06" for r in summary["repeat_offenders"])

    admin_token = _login(client, "hod@college.edu", "admin123")
    xlsx_res = client.get("/api/reports/export/xlsx", headers={"Authorization": f"Bearer {admin_token}"})
    assert xlsx_res.status_code == 200
    assert xlsx_res.content[:2] == b"PK"

    pdf_res = client.get("/api/reports/export/pdf", headers={"Authorization": f"Bearer {admin_token}"})
    assert pdf_res.status_code == 200
    assert pdf_res.content[:4] == b"%PDF"
