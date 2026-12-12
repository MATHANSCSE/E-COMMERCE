"""Analytics REST endpoints for dashboard KPIs, 3D charts, blind spots, and alerts."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.analytics_service import (
    get_blind_spots_metrics,
    get_delay_breakdown,
    get_delivery_times_metrics,
    get_overview_metrics,
    get_proactive_alerts,
    get_top_categories_metrics,
)

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/overview")
def analytics_overview(
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    category: str | None = Query(None),
    status: str | None = Query(None),
    carrier: str | None = Query(None),
    region: str | None = Query(None),
) -> dict:
    return get_overview_metrics(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
    )


@router.get("/delivery-times")
def analytics_delivery_times(
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    category: str | None = Query(None),
    status: str | None = Query(None),
    carrier: str | None = Query(None),
    region: str | None = Query(None),
) -> dict:
    return get_delivery_times_metrics(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
    )


@router.get("/delays")
def analytics_delays(
    group_by: str = Query("carrier", pattern="^(carrier|region|category|reason)$"),
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    category: str | None = Query(None),
    status: str | None = Query(None),
    carrier: str | None = Query(None),
    region: str | None = Query(None),
) -> dict:
    return get_delay_breakdown(
        group_by=group_by,
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
    )


@router.get("/categories")
def analytics_categories(
    sort_by: str = Query("revenue", pattern="^(revenue|orders|order_count|delay_rate|damage_rate)$"),
    limit: int = Query(6, ge=1, le=20),
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    category: str | None = Query(None),
    status: str | None = Query(None),
    carrier: str | None = Query(None),
    region: str | None = Query(None),
) -> dict:
    return get_top_categories_metrics(
        sort_by=sort_by,
        limit=limit,
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
    )


@router.get("/blind-spots")
def analytics_blind_spots(
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    category: str | None = Query(None),
    status: str | None = Query(None),
    carrier: str | None = Query(None),
    region: str | None = Query(None),
) -> dict:
    return get_blind_spots_metrics(
        start_date=start_date,
        end_date=end_date,
        category=category,
        status=status,
        carrier=carrier,
        region=region,
    )


@router.get("/alerts")
def analytics_alerts(
    start_date: str | None = Query(None),
    end_date: str | None = Query(None),
    category: str | None = Query(None),
    status: str | None = Query(None),
    carrier: str | None = Query(None),
    region: str | None = Query(None),
) -> dict:
    return {
        "alerts": get_proactive_alerts(
            start_date=start_date,
            end_date=end_date,
            category=category,
            status=status,
            carrier=carrier,
            region=region,
        )
    }
