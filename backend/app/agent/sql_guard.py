"""Strict read-only SQL validator for AI Agent ad-hoc queries."""

from __future__ import annotations

import re

FORBIDDEN_KEYWORDS = (
    "INSERT",
    "UPDATE",
    "DELETE",
    "DROP",
    "ALTER",
    "CREATE",
    "REPLACE",
    "TRUNCATE",
    "ATTACH",
    "DETACH",
    "PRAGMA",
    "VACUUM",
    "REINDEX",
    "EXEC",
)
ALLOWED_TABLES = {"orders", "product_incidents", "warehouse_damage_claims"}


class UnsafeSQLError(ValueError):
    """Raised when an agent-generated SQL query violates read-only policy."""


def validate_readonly_sql(sql_query: str, max_rows: int = 50) -> str:
    """Validate that sql_query is a single safe SELECT statement over allowed tables."""
    if not sql_query or not sql_query.strip():
        raise UnsafeSQLError("SQL query cannot be empty.")

    cleaned = sql_query.strip()
    if cleaned.endswith(";"):
        cleaned = cleaned[:-1].strip()

    if ";" in cleaned:
        raise UnsafeSQLError("Multiple SQL statements are not allowed.")

    if "--" in cleaned or "/*" in cleaned or "*/" in cleaned:
        raise UnsafeSQLError("SQL comments are not permitted.")

    upper = cleaned.upper()
    if not (upper.startswith("SELECT ") or upper.startswith("WITH ")):
        raise UnsafeSQLError("Only SELECT (or WITH ... SELECT) queries are permitted.")

    for kw in FORBIDDEN_KEYWORDS:
        if re.search(rf"\b{kw}\b", upper):
            raise UnsafeSQLError(f"Forbidden SQL keyword detected: {kw}")

    if re.search(r"\bSQLITE_(MASTER|SCHEMA|TEMP_MASTER)\b", upper):
        raise UnsafeSQLError("Access to internal SQLite metadata tables is blocked.")

    # Verify FROM / JOIN table identifiers belong to allowed whitelist
    cte_names = set(re.findall(r"\b([A-Za-z_][A-Za-z0-9_]*)\s+AS\s*\(", cleaned, flags=re.IGNORECASE))
    referenced_tables = re.findall(r"\b(?:FROM|JOIN)\s+([A-Za-z_][A-Za-z0-9_]*)", cleaned, flags=re.IGNORECASE)
    for table in referenced_tables:
        if table.lower() not in ALLOWED_TABLES and table not in cte_names:
            raise UnsafeSQLError(f"Table '{table}' is not in the allowed read-only whitelist.")

    if not re.search(r"\bLIMIT\s+\d+\b", upper):
        cleaned = f"{cleaned} LIMIT {max_rows}"

    return cleaned
