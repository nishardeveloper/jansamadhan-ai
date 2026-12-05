"""
Thin, provider-agnostic client for an OpenAI-compatible /chat/completions
endpoint. Configured entirely through environment variables (LLM_API_BASE_URL,
LLM_API_KEY, LLM_MODEL_NAME). If unset, `is_configured()` is False and every
caller in this codebase falls back to deterministic logic instead — the app
never pretends to call an LLM it has no credentials for.
"""
import json
import logging
from typing import Optional

import httpx

from app.config import get_settings

logger = logging.getLogger("jansamadhan.ai.llm")
settings = get_settings()


def is_configured() -> bool:
    return bool(settings.LLM_API_BASE_URL and settings.LLM_API_KEY and settings.LLM_MODEL_NAME)


def chat_completion(system_prompt: str, user_prompt: str, json_mode: bool = False) -> Optional[str]:
    """
    Returns the assistant's text, or None if the LLM is not configured or the
    call fails after retries — callers MUST treat None as "fall back", never
    fabricate a response on its behalf.
    """
    if not is_configured():
        return None

    url = f"{settings.LLM_API_BASE_URL.rstrip('/')}/chat/completions"
    headers = {"Authorization": f"Bearer {settings.LLM_API_KEY}", "Content-Type": "application/json"}
    payload = {
        "model": settings.LLM_MODEL_NAME,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.2,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    last_error = None
    for attempt in range(settings.LLM_MAX_RETRIES + 1):
        try:
            with httpx.Client(timeout=settings.LLM_TIMEOUT_SECONDS) as client:
                resp = client.post(url, headers=headers, json=payload)
                resp.raise_for_status()
                data = resp.json()
                return data["choices"][0]["message"]["content"]
        except Exception as exc:  # noqa: BLE001 - we deliberately fall back on any provider error
            last_error = exc
            logger.warning("LLM call failed (attempt %s/%s): %s", attempt + 1, settings.LLM_MAX_RETRIES + 1, exc)
    logger.error("LLM call exhausted retries: %s", last_error)
    return None


def safe_json(text: Optional[str]) -> Optional[dict]:
    if not text:
        return None
    try:
        return json.loads(text)
    except (json.JSONDecodeError, TypeError):
        return None
