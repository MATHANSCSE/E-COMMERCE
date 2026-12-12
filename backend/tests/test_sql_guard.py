"""Unit tests for strict read-only SQL safety guard."""

import pytest

from app.agent.sql_guard import UnsafeSQLError, validate_readonly_sql


def test_allows_safe_select_and_adds_limit():
    sql = validate_readonly_sql("SELECT order_id, status FROM orders WHERE category = 'Electronics'")
    assert sql.startswith("SELECT order_id")
    assert sql.endswith("LIMIT 50")


def test_allows_cte_with_join():
    sql = validate_readonly_sql(
        "WITH dmg AS (SELECT order_id FROM product_incidents) "
        "SELECT o.order_id FROM orders o JOIN dmg d ON o.order_id = d.order_id LIMIT 10"
    )
    assert "LIMIT 10" in sql


@pytest.mark.parametrize(
    "unsafe_sql",
    [
        "",
        "DROP TABLE orders",
        "DELETE FROM orders WHERE order_id = 'ORD-1001'",
        "UPDATE orders SET status = 'Delivered'",
        "INSERT INTO orders VALUES ('1')",
        "SELECT * FROM orders; DROP TABLE orders;",
        "SELECT * FROM orders -- comment",
        "SELECT * FROM sqlite_master",
        "PRAGMA table_info(orders)",
        "SELECT * FROM users",
    ],
)
def test_blocks_unsafe_sql(unsafe_sql: str):
    with pytest.raises(UnsafeSQLError):
        validate_readonly_sql(unsafe_sql)
