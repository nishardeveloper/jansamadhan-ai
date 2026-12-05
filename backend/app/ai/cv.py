"""
Optional image-classification hook. If CV_API_BASE_URL/CV_API_KEY are not
configured (the default), this returns an explicit "not analyzed" result —
it never pretends to have inspected the image. If a provider is configured,
it POSTs the image bytes and returns whatever labels the provider gives,
again with explicit error handling and no fabricated output on failure.
"""
import logging
from typing import Optional

import httpx

from app.config import get_settings

logger = logging.getLogger("jansamadhan.ai.cv")
settings = get_settings()


def is_configured() -> bool:
    return bool(settings.CV_API_BASE_URL and settings.CV_API_KEY)


def analyze_image(image_bytes: bytes, content_type: str) -> dict:
    if not is_configured():
        return {
            "analyzed": False,
            "labels": [],
            "message": "Image saved with the complaint. Automated visual analysis is not "
                       "configured for this deployment, so no AI labels were generated.",
        }
    try:
        with httpx.Client(timeout=settings.LLM_TIMEOUT_SECONDS) as client:
            resp = client.post(
                f"{settings.CV_API_BASE_URL.rstrip('/')}/analyze",
                headers={"Authorization": f"Bearer {settings.CV_API_KEY}"},
                files={"file": ("upload", image_bytes, content_type)},
            )
            resp.raise_for_status()
            data = resp.json()
            return {"analyzed": True, "labels": data.get("labels", []), "message": "Image analyzed."}
    except Exception as exc:  # noqa: BLE001
        logger.warning("CV provider call failed, returning safe fallback: %s", exc)
        return {
            "analyzed": False,
            "labels": [],
            "message": "Image saved with the complaint. Automated visual analysis failed, "
                       "so no AI labels were generated.",
        }
