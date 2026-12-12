"""Paginated & searchable orders drill-down endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.db import build_order_where_clause, query_all, query_one

router = APIRouter(prefix="/api/orders", tags=["orders"])


@router.get("")
def list_orders(
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    category: str | None = Query(None),
    status: str | None = Query(None),
    carrier: str | None = Query(None),
    region: str | None = Query(None),
    search: str | None = Query(None),
    only_blind_spots: bool = Query(False),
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

    extra_clauses: list[str] = []
    if search:
        term = f"%{search.strip()}%"
        extra_clauses.append(
            "(o.order_id LIKE ? OR o.product_name LIKE ? OR o.serial_number LIKE ? OR o.sku LIKE ? OR o.batch_id LIKE ?)"
        )
        params.extend([term, term, term, term, term])
    if only_blind_spots:
        extra_clauses.append("(o.has_complaint = 1 OR o.is_damaged = 1 OR o.is_rto = 1 OR o.sla_breached = 1)")

    if extra_clauses:
        joiner = " AND " if where_sql else "WHERE "
        where_sql = f"{where_sql}{joiner}{' AND '.join(extra_clauses)}"

    count_row = query_one(f"SELECT COUNT(*) AS total FROM orders o {where_sql}", params) or {"total": 0}
    total = int(count_row["total"] or 0)
    offset = (page - 1) * limit

    rows = query_all(
        f"""
        SELECT
            o.order_id, o.order_date, o.status, o.category, o.sku, o.product_name,
            o.serial_number, o.batch_id, o.total_amount, o.carrier, o.shipping_tier,
            o.payment_method, o.is_rto, o.return_reason, o.destination_city, o.destination_region,
            o.delay_reason, o.warehouse_processing_days, o.carrier_transit_days,
            o.delivery_days, o.delay_days, o.sla_breached, o.is_delayed,
            o.has_complaint, o.is_damaged,
            pi.complaint_type, pi.severity AS complaint_severity, pi.refund_amount
        FROM orders o
        LEFT JOIN product_incidents pi ON pi.order_id = o.order_id
        {where_sql}
        ORDER BY o.order_date DESC
        LIMIT ? OFFSET ?
        """,
        [*params, limit, offset],
    )

    return {
        "page": page,
        "limit": limit,
        "total": total,
        "items": rows,
    }
