"""End-to-end API and analytics calculation tests."""

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint_has_seeded_counts():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["orders"] >= 2500
    assert data["incidents"] > 0
    assert data["claims"] > 0


def test_overview_kpis_and_net_revenue_math():
    res = client.get("/api/analytics/overview")
    assert res.status_code == 200
    kpis = res.json()["kpis"]
    assert kpis["total_orders"] >= 2500
    assert 0 <= kpis["on_time_rate"] <= 100
    assert kpis["net_retained_revenue"] <= kpis["total_revenue"]


def test_blind_spots_and_alerts_endpoints():
    bs = client.get("/api/analytics/blind-spots")
    assert bs.status_code == 200
    payload = bs.json()
    assert "silent_failures" in payload
    assert "lag_split" in payload
    assert "rto_analysis" in payload
    assert "faulty_batches" in payload
    assert len(payload["faulty_batches"]) > 0

    alerts = client.get("/api/analytics/alerts")
    assert alerts.status_code == 200
    assert len(alerts.json()["alerts"]) >= 1


def test_complaints_serial_number_lookup():
    res = client.get("/api/complaints?limit=5")
    assert res.status_code == 200
    items = res.json()["items"]
    assert len(items) > 0
    assert items[0]["serial_number"].startswith("SN-")


def test_claims_create_update_and_report_workflow():
    orders_res = client.get("/api/orders?limit=1")
    order = orders_res.json()["items"][0]

    create_res = client.post(
        "/api/claims",
        json={
            "order_id": order["order_id"],
            "serial_number": order["serial_number"],
            "barcode": "BC-TEST-9999",
            "invoice_number": "INV-TEST-2026",
            "damage_type": "Crushed Box",
            "damaged_quantity": 2,
            "unit_price": 100.0,
            "handling_cost": 15.0,
            "claim_type": "Transporter Claim",
            "responsible_party": order["carrier"],
        },
    )
    assert create_res.status_code == 201
    claim = create_res.json()["claim"]
    assert claim["estimated_loss_amount"] == 215.0
    assert claim["claim_status"] == "Pending"

    patch_res = client.patch(
        f"/api/claims/{claim['claim_id']}/status",
        json={
            "claim_status": "Settled",
            "submitted_date": "2026-12-12",
            "claim_reference_number": "REF-TEST-001",
            "settled_amount": 200.0,
        },
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["claim"]["claim_status"] == "Settled"
    assert patch_res.json()["claim"]["settled_amount"] == 200.0

    report_res = client.get(f"/api/claims/{claim['claim_id']}/report")
    assert report_res.status_code == 200
    assert report_res.json()["product_details"]["barcode"] == "BC-TEST-9999"


def test_chat_agent_answers_serial_numbers_and_delays():
    res1 = client.post(
        "/api/chat",
        json={"message": "List complained Electronics serial numbers", "filters": {}},
    )
    assert res1.status_code == 200
    body1 = res1.json()
    assert "SN-" in body1["reply"]
    assert len(body1["tools_used"]) >= 1

    res2 = client.post(
        "/api/chat",
        json={"message": "Show hidden blind spots and COD RTO", "filters": {}},
    )
    assert res2.status_code == 200
    assert "Silent Failures" in res2.json()["reply"]
