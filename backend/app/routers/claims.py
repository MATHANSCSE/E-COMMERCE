"""Warehouse damage detection, photo evidence upload, loss calculation, and claim tracking endpoints."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field

from app.db import get_db, query_all, query_one

router = APIRouter(prefix="/api/claims", tags=["claims"])

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads" / "evidence"
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB

ClaimType = Literal["Supplier Claim", "Transporter Claim", "Insurance Claim"]
ClaimStatus = Literal["Pending", "Under Review", "Approved", "Rejected", "Settled"]


class ClaimCreateRequest(BaseModel):
    order_id: str
    incident_id: str | None = None
    serial_number: str
    barcode: str
    invoice_number: str
    photo_evidence_url: str | None = None
    damage_type: str
    damaged_quantity: int = Field(..., ge=1)
    unit_price: float = Field(..., ge=0)
    handling_cost: float = Field(default=15.0, ge=0)
    estimated_loss_amount: float | None = Field(default=None, ge=0)
    claim_type: ClaimType
    responsible_party: str
    submitted_date: str | None = None
    claim_reference_number: str | None = None


class ClaimStatusUpdateRequest(BaseModel):
    claim_status: ClaimStatus
    submitted_date: str | None = None
    claim_reference_number: str | None = None
    settled_amount: float | None = Field(default=None, ge=0)


@router.post("/upload-evidence")
async def upload_damage_evidence(file: UploadFile = File(...)) -> dict:
    """Validate and store uploaded photo evidence for a damaged warehouse item."""
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Upload JPEG, PNG, or WebP image evidence.",
        )

    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="Image exceeds 5 MB maximum upload size.")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}[file.content_type]
    safe_name = f"evidence_{uuid.uuid4().hex[:12]}{ext}"
    target_path = UPLOAD_DIR / safe_name
    target_path.write_bytes(content)

    return {
        "filename": safe_name,
        "photo_evidence_url": f"/uploads/evidence/{safe_name}",
        "bytes": len(content),
    }


@router.get("")
def list_claims(
    claim_status: str | None = Query(None),
    claim_type: str | None = Query(None),
    search: str | None = Query(None),
    limit: int = Query(50, ge=1, le=200),
) -> dict:
    clauses: list[str] = []
    params: list[str] = []

    if claim_status and claim_status.lower() != "all":
        clauses.append("wc.claim_status = ?")
        params.append(claim_status)
    if claim_type and claim_type.lower() != "all":
        clauses.append("wc.claim_type = ?")
        params.append(claim_type)
    if search:
        term = f"%{search.strip()}%"
        clauses.append(
            "(wc.claim_id LIKE ? OR wc.serial_number LIKE ? OR wc.barcode LIKE ? OR wc.invoice_number LIKE ? OR wc.claim_reference_number LIKE ?)"
        )
        params.extend([term, term, term, term, term])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

    summary = query_one(
        f"""
        SELECT
            COUNT(*) AS total_claims,
            COALESCE(SUM(wc.damaged_quantity), 0) AS total_damaged_qty,
            ROUND(COALESCE(SUM(wc.estimated_loss_amount), 0), 2) AS total_financial_loss,
            ROUND(COALESCE(SUM(wc.settled_amount), 0), 2) AS total_settled_amount,
            SUM(CASE WHEN wc.claim_status IN ('Pending', 'Under Review') THEN 1 ELSE 0 END) AS open_claims,
            SUM(CASE WHEN wc.claim_status = 'Settled' THEN 1 ELSE 0 END) AS settled_claims
        FROM warehouse_damage_claims wc
        {where_sql}
        """,
        params,
    ) or {}

    total_loss = float(summary.get("total_financial_loss") or 0.0)
    settled_amt = float(summary.get("total_settled_amount") or 0.0)
    summary["recovery_rate"] = round((settled_amt / total_loss) * 100.0, 2) if total_loss else 0.0

    items = query_all(
        f"""
        SELECT
            wc.*, o.product_name, o.category, o.carrier
        FROM warehouse_damage_claims wc
        LEFT JOIN orders o ON o.order_id = wc.order_id
        {where_sql}
        ORDER BY wc.created_at DESC
        LIMIT ?
        """,
        [*params, limit],
    )

    return {"summary": summary, "items": items}


@router.post("", status_code=201)
def create_claim(payload: ClaimCreateRequest) -> dict:
    """Create a warehouse damage claim record and compute financial loss."""
    order_exists = query_one("SELECT order_id FROM orders WHERE order_id = ?", (payload.order_id,))
    if not order_exists:
        raise HTTPException(status_code=404, detail=f"Order {payload.order_id} not found.")

    claim_id = f"CLM-{uuid.uuid4().hex[:6].upper()}"
    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    loss = (
        round(payload.estimated_loss_amount, 2)
        if payload.estimated_loss_amount is not None
        else round(payload.damaged_quantity * payload.unit_price + payload.handling_cost, 2)
    )
    status: ClaimStatus = "Under Review" if payload.claim_reference_number else "Pending"
    report_url = f"/api/claims/{claim_id}/report"

    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO warehouse_damage_claims VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            """,
            (
                claim_id,
                payload.order_id,
                payload.incident_id,
                payload.serial_number,
                payload.barcode,
                payload.invoice_number,
                payload.photo_evidence_url,
                payload.damage_type,
                payload.damaged_quantity,
                loss,
                payload.claim_type,
                payload.responsible_party,
                report_url,
                payload.submitted_date,
                payload.claim_reference_number,
                status,
                0.0,
                now_iso,
                now_iso,
            ),
        )
        conn.commit()

    created = query_one("SELECT * FROM warehouse_damage_claims WHERE claim_id = ?", (claim_id,))
    return {"claim": created}


@router.patch("/{claim_id}/status")
def update_claim_status(claim_id: str, payload: ClaimStatusUpdateRequest) -> dict:
    """Update claim submission date, reference number, approval status, or settled amount."""
    existing = query_one("SELECT * FROM warehouse_damage_claims WHERE claim_id = ?", (claim_id,))
    if not existing:
        raise HTTPException(status_code=404, detail=f"Claim {claim_id} not found.")

    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    submitted_date = payload.submitted_date or existing.get("submitted_date")
    ref_number = payload.claim_reference_number or existing.get("claim_reference_number")
    settled_amount = (
        payload.settled_amount if payload.settled_amount is not None else float(existing.get("settled_amount") or 0.0)
    )

    with get_db() as conn:
        conn.execute(
            """
            UPDATE warehouse_damage_claims
            SET claim_status = ?, submitted_date = ?, claim_reference_number = ?, settled_amount = ?, updated_at = ?
            WHERE claim_id = ?
            """,
            (payload.claim_status, submitted_date, ref_number, settled_amount, now_iso, claim_id),
        )
        conn.commit()

    updated = query_one("SELECT * FROM warehouse_damage_claims WHERE claim_id = ?", (claim_id,))
    return {"claim": updated}


@router.get("/{claim_id}/report")
def get_claim_report(claim_id: str) -> dict:
    """Generate a structured claim audit report using evidence and financial loss details."""
    row = query_one(
        """
        SELECT
            wc.*, o.product_name, o.category, o.sku, o.batch_id, o.carrier, o.origin_hub, o.destination_city
        FROM warehouse_damage_claims wc
        LEFT JOIN orders o ON o.order_id = wc.order_id
        WHERE wc.claim_id = ?
        """,
        (claim_id,),
    )
    if not row:
        raise HTTPException(status_code=404, detail=f"Claim {claim_id} not found.")

    return {
        "report_title": f"Warehouse Damage Claim Report - {claim_id}",
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "claim_id": row["claim_id"],
        "claim_status": row["claim_status"],
        "claim_type": row["claim_type"],
        "responsible_party": row["responsible_party"],
        "claim_reference_number": row["claim_reference_number"],
        "submitted_date": row["submitted_date"],
        "product_details": {
            "order_id": row["order_id"],
            "product_name": row.get("product_name"),
            "category": row.get("category"),
            "sku": row.get("sku"),
            "serial_number": row["serial_number"],
            "batch_id": row.get("batch_id"),
            "barcode": row["barcode"],
            "invoice_number": row["invoice_number"],
        },
        "evidence_and_loss": {
            "damage_type": row["damage_type"],
            "damaged_quantity": row["damaged_quantity"],
            "estimated_loss_amount": row["estimated_loss_amount"],
            "settled_amount": row["settled_amount"],
            "photo_evidence_url": row["photo_evidence_url"],
        },
    }
