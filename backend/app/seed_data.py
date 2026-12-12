"""Realistic synthetic dataset generator for orders, product incidents, and damage claims."""

from __future__ import annotations

import argparse
import random
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from app.db import get_db, init_db

SEED_REF_DATE = datetime(2026, 12, 12, 12, 0, 0)

CATEGORIES: dict[str, list[tuple[str, str, str, float]]] = {
    "Electronics": [
        ("Audio", "SKU-EL-101", "Wireless Noise-Canceling Earbuds", 129.0),
        ("Wearables", "SKU-EL-104", "Smart Fitness Watch Pro", 249.0),
        ("Peripherals", "SKU-EL-108", "Mechanical RGB Keyboard", 145.0),
        ("Displays", "SKU-EL-112", "27-inch 4K IPS Monitor", 389.0),
    ],
    "Fashion": [
        ("Footwear", "SKU-FA-201", "Running Cushion Shoes v2", 95.0),
        ("Outerwear", "SKU-FA-205", "Classic Leather Jacket", 189.0),
        ("Apparel", "SKU-FA-210", "Slim Fit Cotton Chino", 58.0),
    ],
    "Home": [
        ("Furniture", "SKU-HM-301", "Ergonomic Mesh Desk Chair", 265.0),
        ("Kitchen", "SKU-HM-304", "Ceramic Espresso Maker", 175.0),
        ("Lighting", "SKU-HM-309", "Smart Ambient Floor Lamp", 89.0),
    ],
    "Beauty": [
        ("Skincare", "SKU-BT-401", "Vitamin C Repair Serum", 48.0),
        ("Haircare", "SKU-BT-405", "Ionic Ceramic Hair Dryer", 112.0),
    ],
    "Sports": [
        ("Fitness", "SKU-SP-501", "Pro Grip Yoga Mat", 45.0),
        ("Equipment", "SKU-SP-506", "Adjustable Dumbbell Set", 160.0),
    ],
    "Books": [
        ("Tech", "SKU-BK-601", "Distributed Systems Architecture", 54.0),
        ("Design", "SKU-BK-604", "Spatial UI Design Patterns", 42.0),
    ],
}

CARRIERS = ["BlueDart", "Delhivery", "FedEx", "DHL"]

HUBS_AND_CITIES: dict[str, list[tuple[str, str]]] = {
    "North": [("Delhi Hub", "New Delhi"), ("Delhi Hub", "Jaipur"), ("Chandigarh Hub", "Chandigarh")],
    "South": [("Chennai Hub", "Chennai"), ("Bengaluru Hub", "Bengaluru"), ("Hyderabad Hub", "Hyderabad")],
    "East": [("Kolkata Hub", "Kolkata"), ("Kolkata Hub", "Patna"), ("Bhubaneswar Hub", "Bhubaneswar")],
    "West": [("Mumbai Hub", "Mumbai"), ("Mumbai Hub", "Pune"), ("Ahmedabad Hub", "Ahmedabad")],
}

DELAY_REASONS = ["Carrier Issue", "Warehouse Backlog", "Weather", "Address Issue"]
COMPLAINT_TYPES = [
    "Damaged in Transit",
    "Defective Unit",
    "Missing Parts",
    "Packaging Torn",
    "Wrong Item",
    "Late Delivery",
]
DAMAGE_TYPES = [
    "Crushed Box",
    "Water Damage",
    "Broken Seal",
    "Manufacturing Defect",
    "Transit Impact",
]


def generate_seed_data(rows: int = 2500, db_path: Path | None = None, seed: int = 42) -> dict[str, int]:
    """Generate and insert synthetic orders, product incidents, and warehouse claims."""
    rng = random.Random(seed)
    init_db(db_path=db_path, reset=True)

    orders_rows: list[tuple[Any, ...]] = []
    incidents_rows: list[tuple[Any, ...]] = []
    claims_rows: list[tuple[Any, ...]] = []

    category_names = list(CATEGORIES.keys())
    category_weights = [0.30, 0.22, 0.18, 0.12, 0.10, 0.08]
    regions = list(HUBS_AND_CITIES.keys())

    incident_seq = 1
    claim_seq = 1

    for idx in range(1, rows + 1):
        order_id = f"ORD-{1000 + idx}"
        days_ago = rng.randint(0, 89)
        order_dt = SEED_REF_DATE - timedelta(
            days=days_ago, hours=rng.randint(0, 23), minutes=rng.randint(0, 59)
        )

        category = rng.choices(category_names, weights=category_weights, k=1)[0]
        sub_cat, sku, product_name, unit_price = rng.choice(CATEGORIES[category])
        quantity = rng.choices([1, 2, 3], weights=[0.74, 0.20, 0.06], k=1)[0]
        total_amount = round(unit_price * quantity, 2)

        region = rng.choice(regions)
        origin_hub, dest_city = rng.choice(HUBS_AND_CITIES[region])
        carrier = rng.choices(CARRIERS, weights=[0.30, 0.28, 0.24, 0.18], k=1)[0]
        shipping_tier = rng.choices(["Express", "Standard"], weights=[0.35, 0.65], k=1)[0]
        promised_sla_days = 2 if shipping_tier == "Express" else 4
        payment_method = rng.choices(["Prepaid", "COD"], weights=[0.62, 0.38], k=1)[0]

        cat_code = category[:2].upper()
        serial_number = f"SN-{cat_code}-2026-{10000 + idx}"
        if category == "Electronics" and rng.random() < 0.16:
            batch_id = "BATCH-2026-W47"  # Intentional faulty batch blind spot
        else:
            week_num = rng.randint(40, 50)
            batch_id = f"BATCH-2026-W{week_num}"

        est_dt = order_dt + timedelta(days=promised_sla_days)

        # Determine lifecycle status
        if days_ago <= 1 and rng.random() < 0.45:
            status = rng.choice(["Processing", "In Transit"])
        elif days_ago in (3, 4) and rng.random() < 0.04:
            status = "Processing"  # Stuck warehouse order > 48h blind spot
        else:
            status = rng.choices(
                ["Delivered", "Delayed", "In Transit", "Cancelled", "Returned"],
                weights=[0.68, 0.14, 0.07, 0.05, 0.06],
                k=1,
            )[0]

        # Processing & transit splits
        warehouse_lag_hours = rng.uniform(4.0, 26.0)
        if origin_hub == "Chennai Hub" and rng.random() < 0.22:
            warehouse_lag_hours = rng.uniform(36.0, 68.0)

        shipped_dt: datetime | None = None
        delivered_dt: datetime | None = None
        warehouse_processing_days: float | None = None
        carrier_transit_days: float | None = None
        delivery_days: float | None = None
        delay_days = 0.0
        sla_breached = 0
        is_delayed = 0
        delay_reason = "None"
        delivery_attempts = 1
        is_rto = 0
        rto_shipping_cost = 0.0
        return_reason = "None"

        if status == "Cancelled":
            pass
        elif status == "Processing":
            if (SEED_REF_DATE - order_dt).total_seconds() > 48 * 3600:
                delay_reason = "Warehouse Backlog"
        elif status == "In Transit":
            shipped_dt = order_dt + timedelta(hours=warehouse_lag_hours)
            warehouse_processing_days = round(warehouse_lag_hours / 24.0, 2)
        else:
            # Delivered, Delayed, or Returned
            shipped_dt = order_dt + timedelta(hours=warehouse_lag_hours)
            warehouse_processing_days = round(warehouse_lag_hours / 24.0, 2)

            base_transit_days = rng.uniform(1.0, 3.2) if shipping_tier == "Express" else rng.uniform(1.8, 3.8)
            carrier_delay_prob = 0.24 if carrier == "BlueDart" else (0.17 if carrier == "Delhivery" else 0.12)

            if status == "Delayed" or rng.random() < carrier_delay_prob:
                extra_delay = rng.uniform(0.8, 4.2)
                if status != "Returned":
                    status = "Delayed"
                delay_reason = rng.choices(DELAY_REASONS, weights=[0.42, 0.31, 0.18, 0.09], k=1)[0]
                if delay_reason == "Warehouse Backlog":
                    warehouse_lag_hours += extra_delay * 24.0 * 0.65
                    shipped_dt = order_dt + timedelta(hours=warehouse_lag_hours)
                    warehouse_processing_days = round(warehouse_lag_hours / 24.0, 2)
                    transit_days = base_transit_days + extra_delay * 0.35
                else:
                    transit_days = base_transit_days + extra_delay
            else:
                transit_days = base_transit_days

            delivered_dt = shipped_dt + timedelta(days=transit_days)
            carrier_transit_days = round(transit_days, 2)
            delivery_days = round((delivered_dt - order_dt).total_seconds() / 86400.0, 2)
            raw_delay = (delivered_dt - est_dt).total_seconds() / 86400.0
            delay_days = round(max(0.0, raw_delay), 2)
            sla_breached = 1 if delivery_days > promised_sla_days else 0
            is_delayed = 1 if (delay_days > 0 or status == "Delayed") else 0

            # COD RTO & non-damage return blind spots
            rto_prob = 0.16 if (payment_method == "COD" and region in ("East", "North")) else (0.09 if payment_method == "COD" else 0.02)
            if status == "Returned" or rng.random() < rto_prob:
                if payment_method == "COD" and rng.random() < 0.72:
                    is_rto = 1
                    delivery_attempts = rng.choice([2, 3])
                    rto_shipping_cost = round(rng.uniform(8.5, 18.0), 2)
                    status = "Returned"
                    return_reason = "Failed COD Delivery"
                elif status == "Returned":
                    delivery_attempts = rng.choice([1, 2])
                    if category == "Fashion":
                        return_reason = rng.choice(["Size Mismatch", "Listing Mismatch", "Changed Mind"])
                    else:
                        return_reason = rng.choice(["Listing Mismatch", "Damaged", "Missing Manual", "Changed Mind"])

        # Blind-spot complaints & damaged products (including on-time silent failures)
        has_complaint = 0
        is_damaged = 0
        complaint_prob = 0.045
        if batch_id == "BATCH-2026-W47":
            complaint_prob = 0.24
        elif carrier == "BlueDart" and category == "Electronics":
            complaint_prob = 0.16
        elif return_reason == "Damaged":
            complaint_prob = 1.0

        if status in ("Delivered", "Delayed", "Returned") and rng.random() < complaint_prob:
            has_complaint = 1
            if batch_id == "BATCH-2026-W47":
                complaint_type = rng.choice(["Defective Unit", "Damaged in Transit", "Missing Parts"])
            elif return_reason == "Damaged" or (carrier == "BlueDart" and category == "Electronics"):
                complaint_type = rng.choice(["Damaged in Transit", "Packaging Torn", "Defective Unit"])
            else:
                complaint_type = rng.choices(
                    COMPLAINT_TYPES, weights=[0.32, 0.26, 0.14, 0.13, 0.08, 0.07], k=1
                )[0]

            is_damaged = 1 if complaint_type in ("Damaged in Transit", "Defective Unit", "Packaging Torn") else 0
            damage_stage = (
                "Manufacturing"
                if complaint_type == "Defective Unit"
                else ("In Transit" if is_damaged else ("Warehouse" if complaint_type in ("Wrong Item", "Missing Parts") else "None"))
            )
            severity = (
                "Critical"
                if (is_damaged and total_amount >= 200)
                else rng.choices(["High", "Medium", "Low"], weights=[0.35, 0.45, 0.20], k=1)[0]
            )
            resolution_status = rng.choice(["Open", "Refunded", "Replaced", "Under Inspection"])
            refund_amount = round(total_amount * rng.uniform(0.35, 1.0), 2) if resolution_status in ("Refunded", "Open") else 0.0
            reported_dt = (delivered_dt or est_dt) + timedelta(hours=rng.randint(2, 48))
            complaint_notes = f"{complaint_type} reported for {product_name} ({serial_number}) via {carrier}."

            incident_id = f"INC-{2000 + incident_seq}"
            incident_seq += 1
            incidents_rows.append(
                (
                    incident_id,
                    order_id,
                    serial_number,
                    sku,
                    batch_id,
                    complaint_type,
                    damage_stage,
                    severity,
                    resolution_status,
                    refund_amount,
                    complaint_notes,
                    reported_dt.isoformat(timespec="seconds"),
                )
            )

            # Escalate subset of damaged incidents into warehouse damage claims
            if is_damaged and rng.random() < 0.36:
                claim_id = f"CLM-{3000 + claim_seq}"
                claim_seq += 1
                damaged_qty = rng.randint(1, max(1, quantity))
                loss_amount = round(damaged_qty * unit_price + rng.uniform(10.0, 25.0), 2)
                if damage_stage == "Manufacturing":
                    claim_type = "Supplier Claim"
                    party = f"{category} OEM Supplier"
                elif damage_stage == "In Transit":
                    claim_type = "Transporter Claim"
                    party = carrier
                else:
                    claim_type = "Insurance Claim"
                    party = "CargoShield Insurance"

                claim_status = rng.choices(
                    ["Pending", "Under Review", "Approved", "Rejected", "Settled"],
                    weights=[0.24, 0.26, 0.20, 0.10, 0.20],
                    k=1,
                )[0]
                submitted_date = (reported_dt + timedelta(days=1)).date().isoformat() if claim_status != "Pending" else None
                ref_num = f"REF-{claim_type[:3].upper()}-{202600 + claim_seq}" if claim_status != "Pending" else None
                settled_amount = round(loss_amount * rng.uniform(0.75, 1.0), 2) if claim_status == "Settled" else 0.0

                claims_rows.append(
                    (
                        claim_id,
                        order_id,
                        incident_id,
                        serial_number,
                        f"BC-{sku.replace('SKU-', '')}-{1000 + idx}",
                        f"INV-2026-{4000 + idx}",
                        f"/uploads/evidence/sample_{claim_id.lower()}.png",
                        rng.choice(DAMAGE_TYPES),
                        damaged_qty,
                        loss_amount,
                        claim_type,
                        party,
                        f"/api/claims/{claim_id}/report",
                        submitted_date,
                        ref_num,
                        claim_status,
                        settled_amount,
                        reported_dt.isoformat(timespec="seconds"),
                        (reported_dt + timedelta(days=2)).isoformat(timespec="seconds"),
                    )
                )

        orders_rows.append(
            (
                order_id,
                order_dt.isoformat(timespec="seconds"),
                shipped_dt.isoformat(timespec="seconds") if shipped_dt else None,
                est_dt.isoformat(timespec="seconds"),
                delivered_dt.isoformat(timespec="seconds") if delivered_dt else None,
                status,
                category,
                sub_cat,
                sku,
                product_name,
                serial_number,
                batch_id,
                quantity,
                unit_price,
                total_amount,
                carrier,
                shipping_tier,
                promised_sla_days,
                payment_method,
                delivery_attempts,
                is_rto,
                rto_shipping_cost,
                return_reason,
                origin_hub,
                dest_city,
                region,
                delay_reason,
                warehouse_processing_days,
                carrier_transit_days,
                delivery_days,
                delay_days,
                sla_breached,
                is_delayed,
                has_complaint,
                is_damaged,
            )
        )

    with get_db(db_path) as conn:
        conn.executemany(
            """
            INSERT INTO orders VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            """,
            orders_rows,
        )
        conn.executemany(
            "INSERT INTO product_incidents VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            incidents_rows,
        )
        conn.executemany(
            "INSERT INTO warehouse_damage_claims VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            claims_rows,
        )
        conn.commit()

    return {
        "orders": len(orders_rows),
        "incidents": len(incidents_rows),
        "claims": len(claims_rows),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed SQLite database for E-Commerce Order Insights")
    parser.add_argument("--rows", type=int, default=2500, help="Number of synthetic orders to generate")
    args = parser.parse_args()
    counts = generate_seed_data(rows=args.rows)
    print(f"Seeded database successfully: {counts}")
