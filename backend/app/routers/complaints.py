"""Product complaints, damaged items, and serial number tracking endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.db import build_order_where_clause, query_all, query_one

router = APIRouter(prefix="/api/complaints", tags=["complaints"])


@router.get("")
def list_complaints(
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    category: str | None = Query(None),
    status: str | None = Query(None),
    carrier: str | None = Query(None),
    region: str | None = Query(None),
    complaint_type: str | None = Query(None),
    serial_number: str | None = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(15, ge=1, le=100),
) -> dict:
    where_sql, params = build_order_where_clause(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
        table_alias="o",
    )

    extra: list[str] = []
    if complaint_type and complaint_type.lower() != "all":
        extra.append("pi.complaint_type = ?")
        params.append(complaint_type)
    if serial_number:
        term = f"%{serial_number.strip()}%"
        extra.append("(pi.serial_number LIKE ? OR pi.sku LIKE ? OR pi.batch_id LIKE ? OR o.product_name LIKE ?)")
        params.extend([term, term, term, term])

    if extra:
        joiner = " AND " if where_sql else "WHERE "
        where_sql = f"{where_sql}{joiner}{' AND '.join(extra)}"

    count_row = query_one(
        f"""
        SELECT COUNT(*) AS total
        FROM product_incidents pi
        JOIN orders o ON o.order_id = pi.order_id
        {where_sql}
        """,
        params,
    ) or {"total": 0}
    total = int(count_row["total"] or 0)
    offset = (page - 1) * limit

    rows = query_all(
        f"""
        SELECT
            pi.incident_id, pi.order_id, pi.serial_number, pi.sku, pi.batch_id,
            pi.complaint_type, pi.damage_stage, pi.severity, pi.resolution_status,
            pi.refund_amount, pi.complaint_notes, pi.reported_at,
            o.product_name, o.category, o.carrier, o.destination_region, o.status AS order_status,
            o.is_delayed, o.is_damaged
        FROM product_incidents pi
        JOIN orders o ON o.order_id = pi.order_id
        {where_sql}
        ORDER BY pi.reported_at DESC
        LIMIT ? OFFSET ?
        """,
        [*params, limit, offset],
    )

    return {"page": page, "limit": limit, "total": total, "items": rows}
