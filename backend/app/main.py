"""FastAPI application entrypoint for E-Commerce Order Insights."""

from __future__ import annotations

from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.db import init_db, query_one
from app.routers import analytics, chat, claims, complaints, orders

# Load .env from project root or backend folder if present
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(PROJECT_ROOT / "backend" / ".env")

init_db()

app = FastAPI(
    title="E-Commerce Order Insights 3D API",
    description="Analytics, blind-spot detection, serial-number complaint tracking, warehouse damage claims, and AI Insights Agent.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOADS_ROOT = Path(__file__).resolve().parent / "uploads"
(UPLOADS_ROOT / "evidence").mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_ROOT)), name="uploads")

app.include_router(analytics.router)
app.include_router(orders.router)
app.include_router(complaints.router)
app.include_router(claims.router)
app.include_router(chat.router)


@app.get("/api/health")
def health_check() -> dict:
    orders_cnt = (query_one("SELECT COUNT(*) AS cnt FROM orders") or {}).get("cnt", 0)
    incidents_cnt = (query_one("SELECT COUNT(*) AS cnt FROM product_incidents") or {}).get("cnt", 0)
    claims_cnt = (query_one("SELECT COUNT(*) AS cnt FROM warehouse_damage_claims") or {}).get("cnt", 0)
    return {
        "status": "ok",
        "orders": orders_cnt,
        "incidents": incidents_cnt,
        "claims": claims_cnt,
    }
