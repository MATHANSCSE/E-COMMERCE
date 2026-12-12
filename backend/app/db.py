"""SQLite database connection, schema management, and shared query helpers."""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Generator

BACKEND_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = BACKEND_DIR / "orders.db"


def get_db_path() -> Path:
    """Resolve SQLite file path from DATABASE_URL env var or default orders.db."""
    db_url = os.getenv("DATABASE_URL", "")
    if db_url.startswith("sqlite:///"):
        raw_path = db_url.replace("sqlite:///", "", 1)
        path = Path(raw_path)
        if not path.is_absolute():
            path = BACKEND_DIR / path
        return path
    return DEFAULT_DB_PATH


@contextmanager
def get_db(db_path: Path | None = None) -> Generator[sqlite3.Connection, None, None]:
    """Yield a SQLite connection with row_factory=sqlite3.Row and foreign keys on."""
    target = db_path or get_db_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
    finally:
        conn.close()


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS orders (
    order_id TEXT PRIMARY KEY,
    order_date TEXT NOT NULL,
    shipped_date TEXT,
    estimated_delivery_date TEXT NOT NULL,
    delivered_date TEXT,
    status TEXT NOT NULL,
    category TEXT NOT NULL,
    sub_category TEXT NOT NULL,
    sku TEXT NOT NULL,
    product_name TEXT NOT NULL,
    serial_number TEXT NOT NULL,
    batch_id TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    total_amount REAL NOT NULL,
    carrier TEXT NOT NULL,
    shipping_tier TEXT NOT NULL,
    promised_sla_days INTEGER NOT NULL,
    payment_method TEXT NOT NULL,
    delivery_attempts INTEGER NOT NULL DEFAULT 1,
    is_rto INTEGER NOT NULL DEFAULT 0,
    rto_shipping_cost REAL NOT NULL DEFAULT 0.0,
    return_reason TEXT NOT NULL DEFAULT 'None',
    origin_hub TEXT NOT NULL,
    destination_city TEXT NOT NULL,
    destination_region TEXT NOT NULL,
    delay_reason TEXT NOT NULL DEFAULT 'None',
    warehouse_processing_days REAL,
    carrier_transit_days REAL,
    delivery_days REAL,
    delay_days REAL NOT NULL DEFAULT 0.0,
    sla_breached INTEGER NOT NULL DEFAULT 0,
    is_delayed INTEGER NOT NULL DEFAULT 0,
    has_complaint INTEGER NOT NULL DEFAULT 0,
    is_damaged INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS product_incidents (
    incident_id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    serial_number TEXT NOT NULL,
    sku TEXT NOT NULL,
    batch_id TEXT NOT NULL,
    complaint_type TEXT NOT NULL,
    damage_stage TEXT NOT NULL,
    severity TEXT NOT NULL,
    resolution_status TEXT NOT NULL,
    refund_amount REAL NOT NULL DEFAULT 0.0,
    complaint_notes TEXT NOT NULL,
    reported_at TEXT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS warehouse_damage_claims (
    claim_id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    incident_id TEXT,
    serial_number TEXT NOT NULL,
    barcode TEXT NOT NULL,
    invoice_number TEXT NOT NULL,
    photo_evidence_url TEXT,
    damage_type TEXT NOT NULL,
    damaged_quantity INTEGER NOT NULL,
    estimated_loss_amount REAL NOT NULL,
    claim_type TEXT NOT NULL,
    responsible_party TEXT NOT NULL,
    claim_report_url TEXT,
    submitted_date TEXT,
    claim_reference_number TEXT,
    claim_status TEXT NOT NULL DEFAULT 'Pending',
    settled_amount REAL NOT NULL DEFAULT 0.0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    FOREIGN KEY (incident_id) REFERENCES product_incidents(incident_id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_order_date ON orders(order_date);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_category ON orders(category);
CREATE INDEX IF NOT EXISTS idx_orders_carrier ON orders(carrier);
CREATE INDEX IF NOT EXISTS idx_orders_region ON orders(destination_region);
CREATE INDEX IF NOT EXISTS idx_orders_delayed ON orders(is_delayed);
CREATE INDEX IF NOT EXISTS idx_orders_serial ON orders(serial_number);
CREATE INDEX IF NOT EXISTS idx_orders_batch ON orders(batch_id);
CREATE INDEX IF NOT EXISTS idx_orders_damaged_complaint ON orders(is_damaged, has_complaint);
CREATE INDEX IF NOT EXISTS idx_orders_rto_payment ON orders(payment_method, is_rto);
CREATE INDEX IF NOT EXISTS idx_orders_sla ON orders(shipping_tier, sla_breached);
CREATE INDEX IF NOT EXISTS idx_incidents_serial ON product_incidents(serial_number);
CREATE INDEX IF NOT EXISTS idx_incidents_type ON product_incidents(complaint_type);
CREATE INDEX IF NOT EXISTS idx_claims_status ON warehouse_damage_claims(claim_status);
CREATE INDEX IF NOT EXISTS idx_claims_type ON warehouse_damage_claims(claim_type);
CREATE INDEX IF NOT EXISTS idx_claims_barcode ON warehouse_damage_claims(barcode);
CREATE INDEX IF NOT EXISTS idx_claims_ref ON warehouse_damage_claims(claim_reference_number);
"""


def init_db(db_path: Path | None = None, reset: bool = False) -> None:
    """Create database tables and indexes; optionally drop existing tables first."""
    with get_db(db_path) as conn:
        if reset:
            conn.executescript(
                """
                DROP TABLE IF EXISTS warehouse_damage_claims;
                DROP TABLE IF EXISTS product_incidents;
                DROP TABLE IF EXISTS orders;
                """
            )
        conn.executescript(SCHEMA_SQL)
        conn.commit()


def query_all(
    sql: str, params: tuple[Any, ...] | list[Any] = (), db_path: Path | None = None
) -> list[dict[str, Any]]:
    """Execute a SELECT query and return rows as plain dicts."""
    with get_db(db_path) as conn:
        cur = conn.execute(sql, params)
        return [dict(row) for row in cur.fetchall()]


def query_one(
    sql: str, params: tuple[Any, ...] | list[Any] = (), db_path: Path | None = None
) -> dict[str, Any] | None:
    """Execute a SELECT query and return the first row as a dict or None."""
    with get_db(db_path) as conn:
        cur = conn.execute(sql, params)
        row = cur.fetchone()
        return dict(row) if row is not None else None


def build_order_where_clause(
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    status: str | None = None,
    carrier: str | None = None,
    region: str | None = None,
    table_alias: str = "",
) -> tuple[str, list[Any]]:
    """Build a parameterized SQL WHERE clause for shared order filters."""
    prefix = f"{table_alias}." if table_alias else ""
    clauses: list[str] = []
    params: list[Any] = []

    if start_date:
        clauses.append(f"substr({prefix}order_date, 1, 10) >= ?")
        params.append(start_date[:10])
    if end_date:
        clauses.append(f"substr({prefix}order_date, 1, 10) <= ?")
        params.append(end_date[:10])
    if category and category.lower() != "all":
        values = [v.strip() for v in category.split(",") if v.strip()]
        placeholders = ",".join("?" for _ in values)
        clauses.append(f"{prefix}category IN ({placeholders})")
        params.extend(values)
    if status and status.lower() != "all":
        values = [v.strip() for v in status.split(",") if v.strip()]
        placeholders = ",".join("?" for _ in values)
        clauses.append(f"{prefix}status IN ({placeholders})")
        params.extend(values)
    if carrier and carrier.lower() != "all":
        values = [v.strip() for v in carrier.split(",") if v.strip()]
        placeholders = ",".join("?" for _ in values)
        clauses.append(f"{prefix}carrier IN ({placeholders})")
        params.extend(values)
    if region and region.lower() != "all":
        values = [v.strip() for v in region.split(",") if v.strip()]
        placeholders = ",".join("?" for _ in values)
        clauses.append(f"{prefix}destination_region IN ({placeholders})")
        params.extend(values)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return where_sql, params
