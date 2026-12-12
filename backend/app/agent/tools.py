"""Deterministic analytics, blind-spot, serial-number, and claim tools for the AI Agent."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from app.agent.sql_guard import UnsafeSQLError, validate_readonly_sql
from app.analytics_service import (
    get_blind_spots_metrics,
    get_delay_breakdown,
    get_overview_metrics,
    get_top_categories_metrics,
)
from app.db import build_order_where_clause, query_all, query_one


def get_order_status_summary(
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    region: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Return order counts, percentages, and revenue per status plus top KPIs."""
    return get_overview_metrics(
        start_date=start_date,
        end_date=end_date,
        category=category,
        region=region,
        db_path=db_path,
    )


def get_delivery_performance(
    group_by: str = "carrier",
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Compute avg, min, max delivery days and on-time rate grouped by carrier, region, or category."""
    col_map = {"carrier": "carrier", "region": "destination_region", "category": "category"}
    col = col_map.get(group_by, "carrier")
    where_sql, params = build_order_where_clause(start_date=start_date, end_date=end_date, category=category)
    delivered_clause = (
        f"{where_sql} AND delivered_date IS NOT NULL AND status != 'Cancelled'"
        if where_sql
        else "WHERE delivered_date IS NOT NULL AND status != 'Cancelled'"
    )

    rows = query_all(
        f"""
        SELECT
            {col} AS group_name,
            COUNT(*) AS delivered_orders,
            ROUND(AVG(delivery_days), 2) AS avg_delivery_days,
            ROUND(MIN(delivery_days), 2) AS min_delivery_days,
            ROUND(MAX(delivery_days), 2) AS max_delivery_days,
            ROUND(AVG(warehouse_processing_days), 2) AS avg_warehouse_days,
            ROUND(AVG(carrier_transit_days), 2) AS avg_transit_days,
            ROUND(100.0 * SUM(CASE WHEN is_delayed = 0 THEN 1 ELSE 0 END) / COUNT(*), 2) AS on_time_rate
        FROM orders
        {delivered_clause}
        GROUP BY {col}
        ORDER BY avg_delivery_days DESC
        """,
        params,
        db_path=db_path,
    )
    return {"group_by": group_by, "groups": rows}


def get_delay_analysis(
    group_by: str = "carrier",
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    region: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Return delayed order counts, delay rate, avg delay days, and top delay reasons."""
    return get_delay_breakdown(
        group_by=group_by,
        start_date=start_date,
        end_date=end_date,
        category=category,
        region=region,
        db_path=db_path,
    )


def get_top_categories(
    metric: str = "revenue",
    limit: int = 5,
    start_date: str | None = None,
    end_date: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Rank product categories by revenue, order_count, delay_rate, or damage_rate."""
    return get_top_categories_metrics(
        sort_by=metric,
        limit=limit,
        start_date=start_date,
        end_date=end_date,
        db_path=db_path,
    )


def get_complaint_and_damage_summary(
    group_by: str = "complaint_type",
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    carrier: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Break down product complaints and damaged items by complaint_type, damage_stage, carrier, category, or batch_id."""
    col_map = {
        "complaint_type": "pi.complaint_type",
        "damage_stage": "pi.damage_stage",
        "carrier": "o.carrier",
        "category": "o.category",
        "batch_id": "pi.batch_id",
    }
    col = col_map.get(group_by, "pi.complaint_type")
    where_sql, params = build_order_where_clause(
        start_date=start_date, end_date=end_date, category=category, carrier=carrier, table_alias="o"
    )

    rows = query_all(
        f"""
        SELECT
            {col} AS group_name,
            COUNT(*) AS incident_count,
            SUM(CASE WHEN o.is_damaged = 1 THEN 1 ELSE 0 END) AS damaged_count,
            SUM(CASE WHEN pi.severity = 'Critical' THEN 1 ELSE 0 END) AS critical_count,
            ROUND(SUM(pi.refund_amount), 2) AS total_refund_amount
        FROM product_incidents pi
        JOIN orders o ON o.order_id = pi.order_id
        {where_sql}
        GROUP BY {col}
        ORDER BY incident_count DESC
        LIMIT 12
        """,
        params,
        db_path=db_path,
    )
    return {"group_by": group_by, "breakdown": rows}


def get_complained_serial_numbers(
    product_name: str | None = None,
    category: str | None = None,
    complaint_type: str | None = None,
    carrier: str | None = None,
    batch_id: str | None = None,
    limit: int = 15,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Return exact serial numbers, SKUs, batch IDs, and notes for complained or damaged units."""
    clauses: list[str] = []
    params: list[Any] = []

    if category and category.lower() != "all":
        clauses.append("o.category = ?")
        params.append(category)
    if carrier and carrier.lower() != "all":
        clauses.append("o.carrier = ?")
        params.append(carrier)
    if complaint_type and complaint_type.lower() != "all":
        clauses.append("pi.complaint_type = ?")
        params.append(complaint_type)
    if batch_id:
        clauses.append("pi.batch_id = ?")
        params.append(batch_id)
    if product_name:
        clauses.append("o.product_name LIKE ?")
        params.append(f"%{product_name}%")

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    rows = query_all(
        f"""
        SELECT
            pi.serial_number,
            pi.sku,
            pi.batch_id,
            pi.order_id,
            o.product_name,
            o.category,
            o.carrier,
            pi.complaint_type,
            pi.damage_stage,
            pi.severity,
            pi.refund_amount,
            pi.complaint_notes
        FROM product_incidents pi
        JOIN orders o ON o.order_id = pi.order_id
        {where_sql}
        ORDER BY
            CASE pi.severity WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END,
            pi.reported_at DESC
        LIMIT ?
        """,
        [*params, limit],
        db_path=db_path,
    )
    return {"count": len(rows), "serial_records": rows}


def detect_hidden_blind_spots(
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    carrier: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Surface silent failures, warehouse vs transit lag, faulty batches, RTO, SLA, and leakage."""
    return get_blind_spots_metrics(
        start_date=start_date,
        end_date=end_date,
        category=category,
        carrier=carrier,
        db_path=db_path,
    )


def get_rto_and_sla_breakdown(
    group_by: str = "region",
    start_date: str | None = None,
    end_date: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Return COD vs Prepaid RTO rates, failed delivery attempts, and SLA breach metrics."""
    blind_spots = get_blind_spots_metrics(start_date=start_date, end_date=end_date, db_path=db_path)
    return {
        "group_by": group_by,
        "rto_analysis": blind_spots["rto_analysis"],
        "sla_breaches": blind_spots["sla_breaches"],
        "return_reasons": blind_spots["return_reasons"],
    }


def get_net_revenue_leakage(
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Compare Gross Revenue against Net Retained Revenue after refunds, cancellations, RTO, and damage."""
    blind_spots = get_blind_spots_metrics(
        start_date=start_date, end_date=end_date, category=category, db_path=db_path
    )
    return blind_spots["revenue_leakage"]


def get_damage_claims_summary(
    claim_type: str | None = None,
    claim_status: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Summarize warehouse damage claims, total financial loss, claim types, and recovery status."""
    clauses: list[str] = []
    params: list[Any] = []
    if claim_type and claim_type.lower() != "all":
        clauses.append("claim_type = ?")
        params.append(claim_type)
    if claim_status and claim_status.lower() != "all":
        clauses.append("claim_status = ?")
        params.append(claim_status)
    if start_date:
        clauses.append("substr(created_at, 1, 10) >= ?")
        params.append(start_date[:10])
    if end_date:
        clauses.append("substr(created_at, 1, 10) <= ?")
        params.append(end_date[:10])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    totals = query_one(
        f"""
        SELECT
            COUNT(*) AS total_claims,
            COALESCE(SUM(damaged_quantity), 0) AS total_damaged_quantity,
            ROUND(COALESCE(SUM(estimated_loss_amount), 0), 2) AS total_financial_loss,
            ROUND(COALESCE(SUM(settled_amount), 0), 2) AS total_settled_amount
        FROM warehouse_damage_claims
        {where_sql}
        """,
        params,
        db_path=db_path,
    ) or {}

    by_type = query_all(
        f"""
        SELECT claim_type, COUNT(*) AS count, ROUND(SUM(estimated_loss_amount), 2) AS financial_loss, ROUND(SUM(settled_amount), 2) AS settled_amount
        FROM warehouse_damage_claims
        {where_sql}
        GROUP BY claim_type
        ORDER BY financial_loss DESC
        """,
        params,
        db_path=db_path,
    )

    by_status = query_all(
        f"""
        SELECT claim_status, COUNT(*) AS count, ROUND(SUM(estimated_loss_amount), 2) AS financial_loss
        FROM warehouse_damage_claims
        {where_sql}
        GROUP BY claim_status
        ORDER BY count DESC
        """,
        params,
        db_path=db_path,
    )

    return {"totals": totals, "by_type": by_type, "by_status": by_status}


def summarize_damage_reports(
    claim_id: str | None = None,
    limit: int = 8,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Return detailed claim records with photo evidence, barcode, invoice, and loss for AI summarization."""
    if claim_id:
        rows = query_all(
            """
            SELECT wc.*, o.product_name, o.category, o.carrier
            FROM warehouse_damage_claims wc
            LEFT JOIN orders o ON o.order_id = wc.order_id
            WHERE wc.claim_id = ?
            """,
            (claim_id,),
            db_path=db_path,
        )
    else:
        rows = query_all(
            """
            SELECT wc.*, o.product_name, o.category, o.carrier
            FROM warehouse_damage_claims wc
            LEFT JOIN orders o ON o.order_id = wc.order_id
            ORDER BY wc.estimated_loss_amount DESC
            LIMIT ?
            """,
            (limit,),
            db_path=db_path,
        )
    return {"claims_count": len(rows), "claims": rows}


def query_orders_readonly(sql_query: str, db_path: Path | None = None) -> dict[str, Any]:
    """Execute a validated read-only SELECT query over orders, product_incidents, or warehouse_damage_claims."""
    try:
        safe_sql = validate_readonly_sql(sql_query)
        rows = query_all(safe_sql, db_path=db_path)
        return {"sql": safe_sql, "row_count": len(rows), "rows": rows}
    except UnsafeSQLError as exc:
        return {"error": f"Blocked unsafe SQL: {exc}"}
    except Exception as exc:
        return {"error": f"SQL execution error: {exc}"}
