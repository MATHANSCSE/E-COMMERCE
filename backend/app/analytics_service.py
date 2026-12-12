"""Shared deterministic analytics queries used by both REST routers and AI Agent tools."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from app.db import build_order_where_clause, query_all, query_one


def _safe_pct(numerator: float, denominator: float) -> float:
    return round((numerator / denominator) * 100.0, 2) if denominator else 0.0


def get_overview_metrics(
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    status: str | None = None,
    carrier: str | None = None,
    region: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Return top KPI summary metrics (including Gross vs Net Revenue) and status breakdown."""
    where_sql, params = build_order_where_clause(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
        table_alias="o",
    )

    agg = query_one(
        f"""
        SELECT
            COUNT(*) AS total_orders,
            SUM(CASE WHEN o.delivered_date IS NOT NULL AND o.status != 'Cancelled' THEN 1 ELSE 0 END) AS completed_orders,
            SUM(CASE WHEN o.delivered_date IS NOT NULL AND o.status != 'Cancelled' AND o.is_delayed = 0 THEN 1 ELSE 0 END) AS on_time_orders,
            AVG(CASE WHEN o.delivered_date IS NOT NULL AND o.status != 'Cancelled' THEN o.delivery_days END) AS avg_delivery_days,
            SUM(CASE WHEN o.is_delayed = 1 THEN 1 ELSE 0 END) AS delayed_orders,
            SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_amount ELSE 0 END) AS gross_revenue,
            SUM(o.rto_shipping_cost) AS total_rto_cost,
            SUM(CASE WHEN o.has_complaint = 1 THEN 1 ELSE 0 END) AS complaint_orders,
            SUM(CASE WHEN o.is_damaged = 1 THEN 1 ELSE 0 END) AS damaged_orders,
            SUM(CASE WHEN o.is_rto = 1 THEN 1 ELSE 0 END) AS rto_orders,
            SUM(CASE WHEN o.sla_breached = 1 THEN 1 ELSE 0 END) AS sla_breached_orders
        FROM orders o
        {where_sql}
        """,
        params,
        db_path=db_path,
    ) or {}

    refund_row = query_one(
        f"""
        SELECT COALESCE(SUM(pi.refund_amount), 0) AS refund_total
        FROM product_incidents pi
        JOIN orders o ON o.order_id = pi.order_id
        {where_sql}
        """,
        params,
        db_path=db_path,
    ) or {}

    claim_row = query_one(
        f"""
        SELECT
            COALESCE(SUM(wc.estimated_loss_amount), 0) AS total_warehouse_loss,
            COALESCE(SUM(wc.settled_amount), 0) AS total_settled
        FROM warehouse_damage_claims wc
        JOIN orders o ON o.order_id = wc.order_id
        {where_sql}
        """,
        params,
        db_path=db_path,
    ) or {}

    total_orders = int(agg.get("total_orders") or 0)
    completed_orders = int(agg.get("completed_orders") or 0)
    on_time_orders = int(agg.get("on_time_orders") or 0)
    delayed_orders = int(agg.get("delayed_orders") or 0)
    gross_revenue = round(float(agg.get("gross_revenue") or 0.0), 2)
    refund_total = round(float(refund_row.get("refund_total") or 0.0), 2)
    rto_cost = round(float(agg.get("total_rto_cost") or 0.0), 2)
    unsettled_loss = max(
        0.0,
        round(
            float(claim_row.get("total_warehouse_loss") or 0.0)
            - float(claim_row.get("total_settled") or 0.0),
            2,
        ),
    )
    net_revenue = round(max(0.0, gross_revenue - refund_total - rto_cost - unsettled_loss), 2)

    status_rows = query_all(
        f"""
        SELECT o.status, COUNT(*) AS count, ROUND(SUM(o.total_amount), 2) AS revenue
        FROM orders o
        {where_sql}
        GROUP BY o.status
        ORDER BY count DESC
        """,
        params,
        db_path=db_path,
    )
    status_breakdown = [
        {
            "status": row["status"],
            "count": int(row["count"]),
            "percentage": _safe_pct(int(row["count"]), total_orders),
            "revenue": float(row["revenue"] or 0.0),
        }
        for row in status_rows
    ]

    return {
        "kpis": {
            "total_orders": total_orders,
            "on_time_rate": _safe_pct(on_time_orders, completed_orders),
            "avg_delivery_days": round(float(agg.get("avg_delivery_days") or 0.0), 2),
            "delayed_orders": delayed_orders,
            "delay_rate": _safe_pct(delayed_orders, total_orders),
            "total_revenue": gross_revenue,
            "net_retained_revenue": net_revenue,
            "damaged_orders": int(agg.get("damaged_orders") or 0),
            "complaint_orders": int(agg.get("complaint_orders") or 0),
            "rto_orders": int(agg.get("rto_orders") or 0),
            "sla_breached_orders": int(agg.get("sla_breached_orders") or 0),
        },
        "status_breakdown": status_breakdown,
    }


def get_delivery_times_metrics(
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    status: str | None = None,
    carrier: str | None = None,
    region: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Return delivery duration buckets, weekly trend, and 3D hub-to-city route stats."""
    where_sql, params = build_order_where_clause(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
    )
    delivered_filter = (
        f"{where_sql} AND delivered_date IS NOT NULL AND status != 'Cancelled'"
        if where_sql
        else "WHERE delivered_date IS NOT NULL AND status != 'Cancelled'"
    )

    bucket_row = query_one(
        f"""
        SELECT
            SUM(CASE WHEN delivery_days <= 2.0 THEN 1 ELSE 0 END) AS b1,
            SUM(CASE WHEN delivery_days > 2.0 AND delivery_days <= 4.0 THEN 1 ELSE 0 END) AS b2,
            SUM(CASE WHEN delivery_days > 4.0 AND delivery_days <= 7.0 THEN 1 ELSE 0 END) AS b3,
            SUM(CASE WHEN delivery_days > 7.0 THEN 1 ELSE 0 END) AS b4
        FROM orders
        {delivered_filter}
        """,
        params,
        db_path=db_path,
    ) or {}

    buckets = [
        {"bucket": "1-2d", "count": int(bucket_row.get("b1") or 0)},
        {"bucket": "3-4d", "count": int(bucket_row.get("b2") or 0)},
        {"bucket": "5-7d", "count": int(bucket_row.get("b3") or 0)},
        {"bucket": "7d+", "count": int(bucket_row.get("b4") or 0)},
    ]

    trend_rows = query_all(
        f"""
        SELECT
            strftime('%Y-W%W', order_date) AS week,
            ROUND(AVG(delivery_days), 2) AS actual_days,
            ROUND(AVG(promised_sla_days), 2) AS estimated_days,
            ROUND(AVG(warehouse_processing_days), 2) AS warehouse_days,
            ROUND(AVG(carrier_transit_days), 2) AS transit_days,
            COUNT(*) AS orders
        FROM orders
        {delivered_filter}
        GROUP BY week
        ORDER BY week ASC
        """,
        params,
        db_path=db_path,
    )

    route_rows = query_all(
        f"""
        SELECT
            origin_hub,
            destination_city,
            destination_region,
            COUNT(*) AS order_count,
            ROUND(AVG(delivery_days), 2) AS avg_delivery_days,
            SUM(CASE WHEN is_delayed = 1 THEN 1 ELSE 0 END) AS delayed_count,
            SUM(CASE WHEN is_damaged = 1 THEN 1 ELSE 0 END) AS damaged_count
        FROM orders
        {delivered_filter}
        GROUP BY origin_hub, destination_city, destination_region
        ORDER BY order_count DESC
        LIMIT 12
        """,
        params,
        db_path=db_path,
    )
    routes = [
        {
            **r,
            "delay_rate": _safe_pct(int(r["delayed_count"] or 0), int(r["order_count"] or 0)),
        }
        for r in route_rows
    ]

    return {"buckets": buckets, "trend": trend_rows, "routes": routes}


def get_delay_breakdown(
    group_by: str = "carrier",
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    status: str | None = None,
    carrier: str | None = None,
    region: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Return delay counts, rates, avg delay days, and top delay reasons."""
    group_column_map = {
        "carrier": "carrier",
        "region": "destination_region",
        "category": "category",
        "reason": "delay_reason",
    }
    col = group_column_map.get(group_by, "carrier")

    where_sql, params = build_order_where_clause(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
    )

    rows = query_all(
        f"""
        SELECT
            {col} AS label,
            COUNT(*) AS total_orders,
            SUM(CASE WHEN is_delayed = 1 THEN 1 ELSE 0 END) AS delayed_orders,
            ROUND(AVG(CASE WHEN is_delayed = 1 THEN delay_days END), 2) AS avg_delay_days,
            ROUND(AVG(CASE WHEN delivered_date IS NOT NULL THEN delivery_days END), 2) AS avg_delivery_days
        FROM orders
        {where_sql}
        GROUP BY {col}
        ORDER BY delayed_orders DESC
        """,
        params,
        db_path=db_path,
    )

    items = []
    for r in rows:
        total = int(r["total_orders"] or 0)
        delayed = int(r["delayed_orders"] or 0)
        top_reason_row = query_one(
            f"""
            SELECT delay_reason, COUNT(*) AS cnt
            FROM orders
            {where_sql + ' AND ' if where_sql else 'WHERE '} {col} = ? AND is_delayed = 1 AND delay_reason != 'None'
            GROUP BY delay_reason
            ORDER BY cnt DESC
            LIMIT 1
            """,
            [*params, r["label"]],
            db_path=db_path,
        )
        items.append(
            {
                "label": r["label"],
                "total_orders": total,
                "delayed_orders": delayed,
                "delay_rate": _safe_pct(delayed, total),
                "avg_delay_days": float(r["avg_delay_days"] or 0.0),
                "avg_delivery_days": float(r["avg_delivery_days"] or 0.0),
                "top_reason": top_reason_row["delay_reason"] if top_reason_row else "None",
            }
        )

    reason_where = f"{where_sql} AND is_delayed = 1 AND delay_reason != 'None'" if where_sql else "WHERE is_delayed = 1 AND delay_reason != 'None'"
    reason_rows = query_all(
        f"""
        SELECT delay_reason AS reason, COUNT(*) AS count, ROUND(AVG(delay_days), 2) AS avg_delay_days
        FROM orders
        {reason_where}
        GROUP BY delay_reason
        ORDER BY count DESC
        """,
        params,
        db_path=db_path,
    )
    total_reason_count = sum(int(r["count"]) for r in reason_rows)
    by_reason = [
        {
            "reason": r["reason"],
            "count": int(r["count"]),
            "percentage": _safe_pct(int(r["count"]), total_reason_count),
            "avg_delay_days": float(r["avg_delay_days"] or 0.0),
        }
        for r in reason_rows
    ]

    return {"group_by": group_by, "items": items, "by_reason": by_reason}


def get_top_categories_metrics(
    sort_by: str = "revenue",
    limit: int = 6,
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    status: str | None = None,
    carrier: str | None = None,
    region: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Rank product categories by revenue, order volume, delay rate, or damage rate."""
    where_sql, params = build_order_where_clause(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
    )

    rows = query_all(
        f"""
        SELECT
            category,
            COUNT(*) AS order_count,
            ROUND(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 2) AS revenue,
            SUM(CASE WHEN is_delayed = 1 THEN 1 ELSE 0 END) AS delayed_orders,
            SUM(CASE WHEN is_damaged = 1 THEN 1 ELSE 0 END) AS damaged_orders,
            SUM(CASE WHEN has_complaint = 1 THEN 1 ELSE 0 END) AS complaint_orders,
            ROUND(AVG(CASE WHEN delivered_date IS NOT NULL THEN delivery_days END), 2) AS avg_delivery_days
        FROM orders
        {where_sql}
        GROUP BY category
        """,
        params,
        db_path=db_path,
    )

    categories = []
    for r in rows:
        total = int(r["order_count"] or 0)
        categories.append(
            {
                "category": r["category"],
                "order_count": total,
                "revenue": float(r["revenue"] or 0.0),
                "delayed_orders": int(r["delayed_orders"] or 0),
                "delay_rate": _safe_pct(int(r["delayed_orders"] or 0), total),
                "damaged_orders": int(r["damaged_orders"] or 0),
                "damage_rate": _safe_pct(int(r["damaged_orders"] or 0), total),
                "complaint_orders": int(r["complaint_orders"] or 0),
                "avg_delivery_days": float(r["avg_delivery_days"] or 0.0),
            }
        )

    sort_key_map = {
        "revenue": lambda x: x["revenue"],
        "orders": lambda x: x["order_count"],
        "order_count": lambda x: x["order_count"],
        "delay_rate": lambda x: x["delay_rate"],
        "damage_rate": lambda x: x["damage_rate"],
    }
    categories.sort(key=sort_key_map.get(sort_by, sort_key_map["revenue"]), reverse=True)
    return {"sort_by": sort_by, "categories": categories[:limit]}


def get_blind_spots_metrics(
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    status: str | None = None,
    carrier: str | None = None,
    region: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Surface hidden e-commerce blind spots: silent failures, lag splits, RTO, SLA, and faulty batches."""
    where_sql, params = build_order_where_clause(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
        table_alias="o",
    )

    summary = query_one(
        f"""
        SELECT
            COUNT(*) AS total_orders,
            SUM(CASE WHEN o.delivered_date IS NOT NULL AND o.is_delayed = 0 THEN 1 ELSE 0 END) AS on_time_orders,
            SUM(CASE WHEN o.delivered_date IS NOT NULL AND o.is_delayed = 0 AND (o.is_damaged = 1 OR o.has_complaint = 1) THEN 1 ELSE 0 END) AS silent_failure_orders,
            ROUND(AVG(CASE WHEN o.warehouse_processing_days IS NOT NULL THEN o.warehouse_processing_days END), 2) AS avg_warehouse_days,
            ROUND(AVG(CASE WHEN o.carrier_transit_days IS NOT NULL THEN o.carrier_transit_days END), 2) AS avg_transit_days,
            SUM(CASE WHEN o.payment_method = 'COD' THEN 1 ELSE 0 END) AS cod_orders,
            SUM(CASE WHEN o.payment_method = 'COD' AND o.is_rto = 1 THEN 1 ELSE 0 END) AS cod_rto_orders,
            SUM(CASE WHEN o.payment_method = 'Prepaid' THEN 1 ELSE 0 END) AS prepaid_orders,
            SUM(CASE WHEN o.payment_method = 'Prepaid' AND o.is_rto = 1 THEN 1 ELSE 0 END) AS prepaid_rto_orders,
            ROUND(SUM(o.rto_shipping_cost), 2) AS total_rto_cost,
            SUM(CASE WHEN o.sla_breached = 1 THEN 1 ELSE 0 END) AS sla_breached_orders,
            SUM(CASE WHEN o.delivered_date IS NOT NULL THEN 1 ELSE 0 END) AS delivered_orders,
            ROUND(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_amount ELSE 0 END), 2) AS gross_revenue,
            ROUND(SUM(CASE WHEN o.status = 'Cancelled' THEN o.total_amount ELSE 0 END), 2) AS cancelled_amount
        FROM orders o
        {where_sql}
        """,
        params,
        db_path=db_path,
    ) or {}

    refund_row = query_one(
        f"""
        SELECT COALESCE(SUM(pi.refund_amount), 0) AS refund_leakage
        FROM product_incidents pi
        JOIN orders o ON o.order_id = pi.order_id
        {where_sql}
        """,
        params,
        db_path=db_path,
    ) or {}

    claims_row = query_one(
        f"""
        SELECT
            COALESCE(SUM(wc.estimated_loss_amount), 0) AS warehouse_loss,
            COALESCE(SUM(wc.settled_amount), 0) AS settled_recovery
        FROM warehouse_damage_claims wc
        JOIN orders o ON o.order_id = wc.order_id
        {where_sql}
        """,
        params,
        db_path=db_path,
    ) or {}

    faulty_batches = query_all(
        f"""
        SELECT
            o.batch_id,
            o.category,
            COUNT(*) AS total_units,
            SUM(CASE WHEN o.has_complaint = 1 OR o.is_damaged = 1 THEN 1 ELSE 0 END) AS incident_units,
            SUM(CASE WHEN o.is_damaged = 1 THEN 1 ELSE 0 END) AS damaged_units
        FROM orders o
        {where_sql}
        GROUP BY o.batch_id, o.category
        HAVING incident_units >= 3
        ORDER BY (CAST(incident_units AS REAL) / COUNT(*)) DESC, incident_units DESC
        LIMIT 6
        """,
        params,
        db_path=db_path,
    )
    for b in faulty_batches:
        b["defect_rate"] = _safe_pct(int(b["incident_units"]), int(b["total_units"]))

    silent_by_carrier = query_all(
        f"""
        SELECT
            o.carrier,
            COUNT(*) AS on_time_total,
            SUM(CASE WHEN o.is_damaged = 1 OR o.has_complaint = 1 THEN 1 ELSE 0 END) AS on_time_damaged
        FROM orders o
        {where_sql + ' AND ' if where_sql else 'WHERE '} o.delivered_date IS NOT NULL AND o.is_delayed = 0
        GROUP BY o.carrier
        ORDER BY on_time_damaged DESC
        """,
        params,
        db_path=db_path,
    )
    for c in silent_by_carrier:
        c["silent_failure_rate"] = _safe_pct(int(c["on_time_damaged"]), int(c["on_time_total"]))

    rto_by_region = query_all(
        f"""
        SELECT
            o.destination_region AS region,
            COUNT(*) AS cod_orders,
            SUM(CASE WHEN o.is_rto = 1 THEN 1 ELSE 0 END) AS rto_orders,
            ROUND(SUM(o.rto_shipping_cost), 2) AS rto_cost
        FROM orders o
        {where_sql + ' AND ' if where_sql else 'WHERE '} o.payment_method = 'COD'
        GROUP BY o.destination_region
        ORDER BY rto_orders DESC
        """,
        params,
        db_path=db_path,
    )
    for r in rto_by_region:
        r["rto_rate"] = _safe_pct(int(r["rto_orders"]), int(r["cod_orders"]))

    sla_by_tier = query_all(
        f"""
        SELECT
            o.shipping_tier,
            COUNT(*) AS delivered_count,
            SUM(CASE WHEN o.sla_breached = 1 THEN 1 ELSE 0 END) AS breached_count,
            ROUND(AVG(o.delivery_days), 2) AS avg_actual_days,
            ROUND(AVG(o.promised_sla_days), 2) AS avg_promised_days
        FROM orders o
        {where_sql + ' AND ' if where_sql else 'WHERE '} o.delivered_date IS NOT NULL
        GROUP BY o.shipping_tier
        """,
        params,
        db_path=db_path,
    )
    for s in sla_by_tier:
        s["breach_rate"] = _safe_pct(int(s["breached_count"]), int(s["delivered_count"]))

    non_damage_returns = query_all(
        f"""
        SELECT o.return_reason AS reason, COUNT(*) AS count
        FROM orders o
        {where_sql + ' AND ' if where_sql else 'WHERE '} o.return_reason != 'None'
        GROUP BY o.return_reason
        ORDER BY count DESC
        """,
        params,
        db_path=db_path,
    )

    gross_rev = float(summary.get("gross_revenue") or 0.0)
    cancelled_amt = float(summary.get("cancelled_amount") or 0.0)
    refund_leakage = round(float(refund_row.get("refund_leakage") or 0.0), 2)
    rto_cost = float(summary.get("total_rto_cost") or 0.0)
    wh_loss = round(float(claims_row.get("warehouse_loss") or 0.0), 2)
    settled_rec = round(float(claims_row.get("settled_recovery") or 0.0), 2)
    unsettled_loss = max(0.0, round(wh_loss - settled_rec, 2))
    net_retained = round(max(0.0, gross_rev - refund_leakage - rto_cost - unsettled_loss), 2)

    return {
        "silent_failures": {
            "on_time_orders": int(summary.get("on_time_orders") or 0),
            "on_time_but_damaged_count": int(summary.get("silent_failure_orders") or 0),
            "silent_failure_rate": _safe_pct(
                int(summary.get("silent_failure_orders") or 0),
                int(summary.get("on_time_orders") or 0),
            ),
            "by_carrier": silent_by_carrier,
        },
        "lag_split": {
            "avg_warehouse_processing_days": float(summary.get("avg_warehouse_days") or 0.0),
            "avg_carrier_transit_days": float(summary.get("avg_transit_days") or 0.0),
        },
        "rto_analysis": {
            "cod_orders": int(summary.get("cod_orders") or 0),
            "cod_rto_orders": int(summary.get("cod_rto_orders") or 0),
            "cod_rto_rate": _safe_pct(
                int(summary.get("cod_rto_orders") or 0),
                int(summary.get("cod_orders") or 0),
            ),
            "prepaid_rto_rate": _safe_pct(
                int(summary.get("prepaid_rto_orders") or 0),
                int(summary.get("prepaid_orders") or 0),
            ),
            "total_rto_shipping_cost": rto_cost,
            "by_region": rto_by_region,
        },
        "sla_breaches": {
            "sla_breached_orders": int(summary.get("sla_breached_orders") or 0),
            "sla_breach_rate": _safe_pct(
                int(summary.get("sla_breached_orders") or 0),
                int(summary.get("delivered_orders") or 0),
            ),
            "by_tier": sla_by_tier,
        },
        "revenue_leakage": {
            "gross_revenue": gross_rev,
            "cancelled_amount": cancelled_amt,
            "refund_leakage": refund_leakage,
            "rto_shipping_cost": rto_cost,
            "warehouse_loss": wh_loss,
            "settled_recovery": settled_rec,
            "unsettled_warehouse_loss": unsettled_loss,
            "net_retained_revenue": net_retained,
        },
        "faulty_batches": faulty_batches,
        "return_reasons": non_damage_returns,
    }


def get_proactive_alerts(
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    status: str | None = None,
    carrier: str | None = None,
    region: str | None = None,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    """Generate top 3 proactive operational blind-spot alerts from live DB anomalies."""
    alerts: list[dict[str, Any]] = []
    blind_spots = get_blind_spots_metrics(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
        db_path=db_path,
    )

    # 1. Faulty batch alert
    if blind_spots["faulty_batches"]:
        top_batch = blind_spots["faulty_batches"][0]
        alerts.append(
            {
                "id": "alert-faulty-batch",
                "severity": "critical",
                "title": f"Faulty Batch Spike: {top_batch['batch_id']}",
                "message": (
                    f"{top_batch['category']} batch {top_batch['batch_id']} has a "
                    f"{top_batch['defect_rate']}% complaint/defect rate "
                    f"({top_batch['incident_units']} of {top_batch['total_units']} units)."
                ),
            }
        )

    # 2. Stuck warehouse orders > 48h
    where_sql, params = build_order_where_clause(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
    )
    stuck_row = query_one(
        f"""
        SELECT COUNT(*) AS stuck_count
        FROM orders
        {where_sql + ' AND ' if where_sql else 'WHERE '} status = 'Processing' AND delay_reason = 'Warehouse Backlog'
        """,
        params,
        db_path=db_path,
    ) or {}
    stuck_count = int(stuck_row.get("stuck_count") or 0)
    if stuck_count > 0:
        alerts.append(
            {
                "id": "alert-warehouse-stuck",
                "severity": "warning",
                "title": f"{stuck_count} Orders Stuck in Warehouse Processing (>48h)",
                "message": "Orders awaiting dispatch past 48 hours due to Warehouse Backlog.",
            }
        )

    # 3. COD RTO or Silent Failure anomaly
    rto_regions = blind_spots["rto_analysis"]["by_region"]
    if rto_regions:
        worst_rto = max(rto_regions, key=lambda x: x["rto_rate"])
        alerts.append(
            {
                "id": "alert-cod-rto",
                "severity": "warning",
                "title": f"High COD RTO in {worst_rto['region']} Region ({worst_rto['rto_rate']}%)",
                "message": (
                    f"{worst_rto['rto_orders']} failed COD deliveries in {worst_rto['region']} "
                    f"cost ${worst_rto['rto_cost']:,.2f} in reverse shipping."
                ),
            }
        )

    return alerts[:3]
