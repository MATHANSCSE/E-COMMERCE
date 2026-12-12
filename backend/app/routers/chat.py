"""Conversational AI Agent endpoint."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.agent.orchestrator import run_agent_chat

router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatMessage] = Field(default_factory=list)
    filters: dict[str, Any] = Field(default_factory=dict)


@router.post("")
def chat_with_agent(payload: ChatRequest) -> dict[str, Any]:
    history_dicts = [m.model_dump() for m in payload.history]
    return run_agent_chat(
        message=payload.message,
        history=history_dicts,
        filters=payload.filters,
    )
