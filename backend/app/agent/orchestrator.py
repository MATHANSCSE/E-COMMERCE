"""AI Agent Orchestrator supporting Gemini function-calling and deterministic SQL fallback."""

from __future__ import annotations

import os
import re
from typing import Any

from app.agent import tools

SYSTEM_PROMPT = """You are the E-Commerce Order Insights Assistant.
Your job is to answer operational questions about order statuses, delivery times,
shipping delays, carriers, regions, top product categories, product complaints,
damaged product serial numbers, warehouse damage claims, COD RTO, SLA breaches,
and net revenue leakage.

STRICT RULES:
1. NEVER guess or invent numbers or serial numbers. Always call one or more analytics tools first.
2. Respect the user's active dashboard filters unless they explicitly ask to compare all data.
3. If a tool returns 0 matching rows, state that clearly and suggest relaxing a filter.
4. Keep answers concise, structured with bullet points, and highlight actionable insights.
5. Only use query_orders_readonly when the structured tools cannot answer the specific breakdown."""

CATEGORIES = ("Electronics", "Fashion", "Home", "Beauty", "Sports", "Books")
CARRIERS = ("BlueDart", "Delhivery", "FedEx", "DHL")
REGIONS = ("North", "South", "East", "West")


def _extract_filter_hints(question: str, active_filters: dict[str, Any]) -> dict[str, Any]:
    """Merge active dashboard filters with explicit entities mentioned in the question."""
    q_lower = question.lower()
    merged = {
        "start_date": active_filters.get("start_date") or None,
        "end_date": active_filters.get("end_date") or None,
        "category": active_filters.get("category") if active_filters.get("category") not in (None, "", "All") else None,
        "carrier": active_filters.get("carrier") if active_filters.get("carrier") not in (None, "", "All") else None,
        "region": active_filters.get("region") if active_filters.get("region") not in (None, "", "All") else None,
    }
    for cat in CATEGORIES:
        if cat.lower() in q_lower:
            merged["category"] = cat
    for car in CARRIERS:
        if car.lower() in q_lower:
            merged["carrier"] = car
    for reg in REGIONS:
        if reg.lower() in q_lower:
            merged["region"] = reg
    return merged


def _build_gemini_tools(tools_used: list[dict[str, Any]]) -> list[Any]:
    """Create wrapped tool functions that record every tool invocation for UI transparency."""

    def get_order_status_summary(
        start_date: str | None = None,
        end_date: str | None = None,
        category: str | None = None,
        region: str | None = None,
    ) -> dict[str, Any]:
        """Get overall KPIs (orders, on-time %, revenue) and counts per order status."""
        args = {"start_date": start_date, "end_date": end_date, "category": category, "region": region}
        tools_used.append({"tool": "get_order_status_summary", "args": args})
        return tools.get_order_status_summary(**args)

    def get_delivery_performance(
        group_by: str = "carrier",
        start_date: str | None = None,
        end_date: str | None = None,
        category: str | None = None,
    ) -> dict[str, Any]:
        """Get avg/min/max delivery days, warehouse vs transit lag, and on-time % grouped by carrier, region, or category."""
        args = {"group_by": group_by, "start_date": start_date, "end_date": end_date, "category": category}
        tools_used.append({"tool": "get_delivery_performance", "args": args})
        return tools.get_delivery_performance(**args)

    def get_delay_analysis(
        group_by: str = "carrier",
        start_date: str | None = None,
        end_date: str | None = None,
        category: str | None = None,
        region: str | None = None,
    ) -> dict[str, Any]:
        """Get delayed order counts, delay rate, avg delay days, and top delay reasons."""
        args = {
            "group_by": group_by,
            "start_date": start_date,
            "end_date": end_date,
            "category": category,
            "region": region,
        }
        tools_used.append({"tool": "get_delay_analysis", "args": args})
        return tools.get_delay_analysis(**args)

    def get_top_categories(
        metric: str = "revenue",
        limit: int = 5,
        start_date: str | None = None,
        end_date: str | None = None,
    ) -> dict[str, Any]:
        """Rank product categories by revenue, order_count, delay_rate, or damage_rate."""
        args = {"metric": metric, "limit": limit, "start_date": start_date, "end_date": end_date}
        tools_used.append({"tool": "get_top_categories", "args": args})
        return tools.get_top_categories(**args)

    def get_complaint_and_damage_summary(
        group_by: str = "complaint_type",
        start_date: str | None = None,
        end_date: str | None = None,
        category: str | None = None,
        carrier: str | None = None,
    ) -> dict[str, Any]:
        """Break down product complaints and damaged items by complaint_type, damage_stage, carrier, category, or batch_id."""
        args = {
            "group_by": group_by,
            "start_date": start_date,
            "end_date": end_date,
            "category": category,
            "carrier": carrier,
        }
        tools_used.append({"tool": "get_complaint_and_damage_summary", "args": args})
        return tools.get_complaint_and_damage_summary(**args)

    def get_complained_serial_numbers(
        product_name: str | None = None,
        category: str | None = None,
        complaint_type: str | None = None,
        carrier: str | None = None,
        batch_id: str | None = None,
        limit: int = 15,
    ) -> dict[str, Any]:
        """Fetch exact serial numbers, SKUs, batch IDs, and notes for complained or damaged products."""
        args = {
            "product_name": product_name,
            "category": category,
            "complaint_type": complaint_type,
            "carrier": carrier,
            "batch_id": batch_id,
            "limit": limit,
        }
        tools_used.append({"tool": "get_complained_serial_numbers", "args": args})
        return tools.get_complained_serial_numbers(**args)

    def detect_hidden_blind_spots(
        start_date: str | None = None,
        end_date: str | None = None,
        category: str | None = None,
        carrier: str | None = None,
    ) -> dict[str, Any]:
        """Detect silent failures (on-time yet damaged), faulty batches, warehouse vs transit lag, RTO, SLA, and leakage."""
        args = {"start_date": start_date, "end_date": end_date, "category": category, "carrier": carrier}
        tools_used.append({"tool": "detect_hidden_blind_spots", "args": args})
        return tools.detect_hidden_blind_spots(**args)

    def get_rto_and_sla_breakdown(
        group_by: str = "region",
        start_date: str | None = None,
        end_date: str | None = None,
    ) -> dict[str, Any]:
        """Get COD vs Prepaid RTO rate, reverse shipping cost, and Express/Standard SLA breach rates."""
        args = {"group_by": group_by, "start_date": start_date, "end_date": end_date}
        tools_used.append({"tool": "get_rto_and_sla_breakdown", "args": args})
        return tools.get_rto_and_sla_breakdown(**args)

    def get_net_revenue_leakage(
        start_date: str | None = None,
        end_date: str | None = None,
        category: str | None = None,
    ) -> dict[str, Any]:
        """Compare Gross Revenue vs Net Retained Revenue after refunds, cancellations, RTO, and damage loss."""
        args = {"start_date": start_date, "end_date": end_date, "category": category}
        tools_used.append({"tool": "get_net_revenue_leakage", "args": args})
        return tools.get_net_revenue_leakage(**args)

    def get_damage_claims_summary(
        claim_type: str | None = None,
        claim_status: str | None = None,
        start_date: str | None = None,
        end_date: str | None = None,
    ) -> dict[str, Any]:
        """Summarize warehouse damage claims, total financial loss, and Pending/Settled recovery amounts."""
        args = {
            "claim_type": claim_type,
            "claim_status": claim_status,
            "start_date": start_date,
            "end_date": end_date,
        }
        tools_used.append({"tool": "get_damage_claims_summary", "args": args})
        return tools.get_damage_claims_summary(**args)

    def summarize_damage_reports(claim_id: str | None = None, limit: int = 8) -> dict[str, Any]:
        """Retrieve detailed warehouse damage claim evidence, barcodes, invoices, and losses."""
        args = {"claim_id": claim_id, "limit": limit}
        tools_used.append({"tool": "summarize_damage_reports", "args": args})
        return tools.summarize_damage_reports(**args)

    def query_orders_readonly(sql_query: str) -> dict[str, Any]:
        """Run a read-only SELECT SQL query over orders, product_incidents, or warehouse_damage_claims."""
        tools_used.append({"tool": "query_orders_readonly", "args": {"sql_query": sql_query}})
        return tools.query_orders_readonly(sql_query=sql_query)

    return [
        get_order_status_summary,
        get_delivery_performance,
        get_delay_analysis,
        get_top_categories,
        get_complaint_and_damage_summary,
        get_complained_serial_numbers,
        detect_hidden_blind_spots,
        get_rto_and_sla_breakdown,
        get_net_revenue_leakage,
        get_damage_claims_summary,
        summarize_damage_reports,
        query_orders_readonly,
    ]


def _run_deterministic_fallback(question: str, filters: dict[str, Any]) -> dict[str, Any]:
    """Answer directly from deterministic SQL tools when no Gemini API key is configured."""
    q = question.lower()
    hints = _extract_filter_hints(question, filters)
    tools_used: list[dict[str, Any]] = []

    if any(k in q for k in ("serial", "sn-", "batch", "sku", "complaint")):
        batch_match = re.search(r"(BATCH-\d{4}-W\d{2})", question, flags=re.IGNORECASE)
        batch_id = batch_match.group(1).upper() if batch_match else None
        serial_res = tools.get_complained_serial_numbers(
            category=hints["category"],
            carrier=hints["carrier"],
            batch_id=batch_id,
            limit=8,
        )
        tools_used.append(
            {
                "tool": "get_complained_serial_numbers",
                "args": {"category": hints["category"], "carrier": hints["carrier"], "batch_id": batch_id},
            }
        )
        summary_res = tools.get_complaint_and_damage_summary(
            group_by="complaint_type",
            start_date=hints["start_date"],
            end_date=hints["end_date"],
            category=hints["category"],
            carrier=hints["carrier"],
        )
        tools_used.append({"tool": "get_complaint_and_damage_summary", "args": {"group_by": "complaint_type"}})

        records = serial_res["serial_records"]
        if not records:
            return {
                "reply": "No complained or damaged serial numbers matched the current filters. Try widening the category or carrier filter.",
                "tools_used": tools_used,
                "suggested_followups": ["Show all blind spots", "Summarize warehouse damage claims"],
                "mode": "sql-fallback",
            }

        lines = [f"Found **{serial_res['count']} complained/damaged product serial records** (top items):"]
        for r in records[:5]:
            lines.append(
                f"- `{r['serial_number']}` | **{r['product_name']}** (`{r['batch_id']}`) — "
                f"*{r['complaint_type']}* ({r['severity']}) via {r['carrier']} | Refund: `${r['refund_amount']}`"
            )
        if summary_res["breakdown"]:
            top_comp = summary_res["breakdown"][0]
            lines.append(
                f"\n**Top Complaint Type:** `{top_comp['group_name']}` ({top_comp['incident_count']} incidents, "
                f"${top_comp['total_refund_amount']:,.2f} refunds)."
            )
        return {
            "reply": "\n".join(lines),
            "tools_used": tools_used,
            "suggested_followups": [
                "Which batch has the highest defect rate?",
                "Summarize warehouse damage claims and financial loss",
            ],
            "mode": "sql-fallback",
        }

    if any(k in q for k in ("claim", "warehouse damage", "financial loss", "insurance", "supplier", "transporter")):
        claims_res = tools.get_damage_claims_summary(
            start_date=hints["start_date"], end_date=hints["end_date"]
        )
        tools_used.append({"tool": "get_damage_claims_summary", "args": {}})
        totals = claims_res["totals"]
        lines = [
            f"**Warehouse Damage Claims Summary** ({totals['total_claims']} claims, "
            f"{totals['total_damaged_quantity']} damaged units):",
            f"- **Total Financial Loss:** `${totals['total_financial_loss']:,.2f}`",
            f"- **Settled / Recovered:** `${totals['total_settled_amount']:,.2f}`",
        ]
        if claims_res["by_type"]:
            lines.append("\n**Breakdown by Claim Type:**")
            for row in claims_res["by_type"]:
                lines.append(
                    f"- **{row['claim_type']}**: {row['count']} claims | Loss: `${row['financial_loss']:,.2f}` | Settled: `${row['settled_amount']:,.2f}`"
                )
        if claims_res["by_status"]:
            status_str = ", ".join(f"{s['claim_status']}: {s['count']}" for s in claims_res["by_status"])
            lines.append(f"\n**Approval Pipeline:** {status_str}")
        return {
            "reply": "\n".join(lines),
            "tools_used": tools_used,
            "suggested_followups": ["List damaged Electronics serial numbers", "What is our Net Retained Revenue?"],
            "mode": "sql-fallback",
        }

    if any(k in q for k in ("rto", "cod", "sla", "net revenue", "leakage", "blind spot", "silent", "warehouse lag")):
        bs = tools.detect_hidden_blind_spots(
            start_date=hints["start_date"],
            end_date=hints["end_date"],
            category=hints["category"],
            carrier=hints["carrier"],
        )
        tools_used.append({"tool": "detect_hidden_blind_spots", "args": hints})
        sf = bs["silent_failures"]
        lag = bs["lag_split"]
        rto = bs["rto_analysis"]
        sla = bs["sla_breaches"]
        rev = bs["revenue_leakage"]
        lines = [
            "**Hidden E-Commerce Blind Spots Detected:**",
            f"- **Silent Failures (On-Time Yet Damaged/Complained):** {sf['on_time_but_damaged_count']} orders "
            f"({sf['silent_failure_rate']}% of on-time deliveries).",
            f"- **Warehouse vs Carrier Lag:** Avg Warehouse Packing = **{lag['avg_warehouse_processing_days']}d** vs "
            f"Avg Carrier Transit = **{lag['avg_carrier_transit_days']}d**.",
            f"- **COD RTO Risk:** {rto['cod_rto_orders']} failed COD orders (**{rto['cod_rto_rate']}%** vs Prepaid {rto['prepaid_rto_rate']}%), "
            f"costing `${rto['total_rto_shipping_cost']:,.2f}` in reverse shipping.",
            f"- **SLA Breaches:** {sla['sla_breached_orders']} delivered orders missed promised SLA (**{sla['sla_breach_rate']}%**).",
            f"- **Gross vs Net Revenue:** Gross `${rev['gross_revenue']:,.2f}` → Net Retained `${rev['net_retained_revenue']:,.2f}` "
            f"(after `${rev['refund_leakage']:,.2f}` refunds, `${rev['rto_shipping_cost']:,.2f}` RTO, `${rev['unsettled_warehouse_loss']:,.2f}` unsettled claims).",
        ]
        if bs["faulty_batches"]:
            top_b = bs["faulty_batches"][0]
            lines.append(
                f"- **Top Faulty Batch:** `{top_b['batch_id']}` ({top_b['category']}) — **{top_b['defect_rate']}%** defect rate."
            )
        return {
            "reply": "\n".join(lines),
            "tools_used": tools_used,
            "suggested_followups": [
                "Show serial numbers in faulty batch BATCH-2026-W47",
                "Which carrier has the highest delay rate?",
            ],
            "mode": "sql-fallback",
        }

    if any(k in q for k in ("categor", "top", "revenue", "sales", "product")):
        cat_res = tools.get_top_categories(
            metric="revenue",
            limit=6,
            start_date=hints["start_date"],
            end_date=hints["end_date"],
        )
        tools_used.append({"tool": "get_top_categories", "args": {"metric": "revenue", "limit": 6}})
        lines = ["**Top Categories Performance (Ranked by Revenue):**"]
        for i, c in enumerate(cat_res["categories"], start=1):
            lines.append(
                f"{i}. **{c['category']}** — `${c['revenue']:,.2f}` ({c['order_count']} orders) | "
                f"Delay Rate: **{c['delay_rate']}%** | Damage Rate: **{c['damage_rate']}%**"
            )
        return {
            "reply": "\n".join(lines),
            "tools_used": tools_used,
            "suggested_followups": [
                "Why are Electronics orders delayed?",
                "List damaged Electronics serial numbers",
            ],
            "mode": "sql-fallback",
        }

    if any(k in q for k in ("delay", "late", "carrier", "slow", "why", "region", "deliver")):
        delay_res = tools.get_delay_analysis(
            group_by="carrier",
            start_date=hints["start_date"],
            end_date=hints["end_date"],
            category=hints["category"],
            region=hints["region"],
        )
        tools_used.append({"tool": "get_delay_analysis", "args": {"group_by": "carrier", **hints}})
        lines = ["**Delay & Carrier Performance Breakdown:**"]
        for item in delay_res["items"]:
            lines.append(
                f"- **{item['label']}**: **{item['delay_rate']}%** delay rate ({item['delayed_orders']}/{item['total_orders']} orders), "
                f"avg **{item['avg_delay_days']}** delay days — Top cause: *{item['top_reason']}*"
            )
        if delay_res["by_reason"]:
            reasons = ", ".join(f"{r['reason']} ({r['percentage']}%)" for r in delay_res["by_reason"][:3])
            lines.append(f"\n**Root Causes:** {reasons}")
        return {
            "reply": "\n".join(lines),
            "tools_used": tools_used,
            "suggested_followups": [
                "Detect hidden blind spots and silent failures",
                "Which category has the highest delay rate?",
            ],
            "mode": "sql-fallback",
        }

    # General overview fallback
    ov = tools.get_order_status_summary(
        start_date=hints["start_date"],
        end_date=hints["end_date"],
        category=hints["category"],
        region=hints["region"],
    )
    tools_used.append({"tool": "get_order_status_summary", "args": hints})
    k = ov["kpis"]
    lines = [
        "**Order Insights Summary:**",
        f"- **Total Orders:** {k['total_orders']:,} | **On-Time Rate:** {k['on_time_rate']}% | **Avg Delivery:** {k['avg_delivery_days']} days",
        f"- **Delayed Orders:** {k['delayed_orders']} ({k['delay_rate']}%) | **Damaged Orders:** {k['damaged_orders']} | **Complaints:** {k['complaint_orders']}",
        f"- **Gross Revenue:** `${k['total_revenue']:,.2f}` | **Net Retained Revenue:** `${k['net_retained_revenue']:,.2f}`",
    ]
    return {
        "reply": "\n".join(lines),
        "tools_used": tools_used,
        "suggested_followups": [
            "Why are orders delayed?",
            "Show top categories by revenue",
            "List damaged Electronics serial numbers",
            "Show hidden blind spots and COD RTO",
        ],
        "mode": "sql-fallback",
    }


def run_agent_chat(
    message: str,
    history: list[dict[str, str]] | None = None,
    filters: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Run the AI Agent using Gemini tool-calling if GEMINI_API_KEY is set, else deterministic SQL fallback."""
    active_filters = filters or {}
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("LLM_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    if not api_key:
        return _run_deterministic_fallback(message, active_filters)

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        tools_used: list[dict[str, Any]] = []
        tool_fns = _build_gemini_tools(tools_used)

        filter_context = f"Active Dashboard Filters: {active_filters}"
        transcript = ""
        if history:
            recent = history[-6:]
            transcript = "\n".join(f"{m.get('role', 'user').upper()}: {m.get('content', '')}" for m in recent)

        prompt = f"{filter_context}\n{transcript}\nUSER: {message}".strip()

        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                tools=tool_fns,
                temperature=0.2,
            ),
        )
        reply_text = response.text or "No response generated."
        return {
            "reply": reply_text,
            "tools_used": tools_used,
            "suggested_followups": [
                "Show hidden blind spots and silent failures",
                "List complained product serial numbers",
                "Summarize warehouse damage claims",
            ],
            "mode": "gemini-agent",
        }
    except Exception:
        # Graceful fallback keeps chat working even on expired key or rate limit
        fallback = _run_deterministic_fallback(message, active_filters)
        fallback["mode"] = "sql-fallback"
        return fallback
