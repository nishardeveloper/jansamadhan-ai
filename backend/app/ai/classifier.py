"""
Three-tier complaint categorization, strongest-first, always graceful:

  1. LLM (only if LLM_API_BASE_URL/KEY/MODEL are configured) — most flexible,
     understands Hindi/English and free-form phrasing.
  2. Trained ML baseline (app/ml/model.joblib, TF-IDF + Logistic Regression)
     — deterministic, works fully offline, documented accuracy in
     app/ml/evaluation_report.json.
  3. Keyword rule-based fallback — always available, zero dependencies.

Every result reports which tier produced it (`source`) and a confidence
score, so the frontend/admin can see when a result is a low-confidence
fallback rather than silently presenting it as certain.
"""
import logging
from pathlib import Path
from typing import Optional, Tuple

import joblib

from app.ai import llm_client
from app.models import GrievanceCategory

logger = logging.getLogger("jansamadhan.ai.classifier")

MODEL_PATH = Path(__file__).parent.parent / "ml" / "model.joblib"
_model_cache = None

KEYWORD_RULES = {
    GrievanceCategory.GARBAGE: ["garbage", "trash", "waste", "dustbin", "rubbish", "kachra", "kooda"],
    GrievanceCategory.POTHOLE: ["pothole", "road damage", "crater", "gaddha", "road broken"],
    GrievanceCategory.DRAINAGE: ["drain", "sewage", "sewer", "waterlogging", "nali", "flood"],
    GrievanceCategory.WATER_SUPPLY: ["water supply", "no water", "water pressure", "pipeline leak", "paani"],
    GrievanceCategory.STREETLIGHT: ["streetlight", "street light", "lamp post", "pole light", "bijli ka khamba"],
    GrievanceCategory.ELECTRICITY: ["power cut", "electricity", "transformer", "exposed wire", "bijli"],
    GrievanceCategory.SANITATION: ["toilet", "sanitation", "unhygienic", "foul smell", "safai"],
}


def _load_model():
    global _model_cache
    if _model_cache is None and MODEL_PATH.exists():
        try:
            _model_cache = joblib.load(MODEL_PATH)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Failed to load ML classifier model: %s", exc)
            _model_cache = False  # sentinel: tried and failed, don't retry every call
    return _model_cache or None


def _rule_based(text: str) -> Tuple[GrievanceCategory, float]:
    lowered = text.lower()
    for category, keywords in KEYWORD_RULES.items():
        if any(kw in lowered for kw in keywords):
            return category, 0.55  # modest, explicit confidence for a keyword match
    return GrievanceCategory.OTHER, 0.3


def _ml_based(text: str) -> Optional[Tuple[GrievanceCategory, float]]:
    model = _load_model()
    if model is None:
        return None
    try:
        proba = model.predict_proba([text])[0]
        classes = model.classes_
        best_idx = proba.argmax()
        category = GrievanceCategory(classes[best_idx])
        confidence = float(proba[best_idx])
        return category, confidence
    except Exception as exc:  # noqa: BLE001
        logger.warning("ML classifier inference failed, falling back: %s", exc)
        return None


def _llm_based(text: str) -> Optional[Tuple[GrievanceCategory, float]]:
    if not llm_client.is_configured():
        return None
    valid = [c.value for c in GrievanceCategory]
    system = (
        "You classify Indian civic grievance reports into exactly one category "
        f"from this fixed list: {valid}. Respond with ONLY a JSON object: "
        '{"category": "<one of the list>", "confidence": <0-1 float>}.'
    )
    raw = llm_client.chat_completion(system, text, json_mode=True)
    parsed = llm_client.safe_json(raw)
    if not parsed or parsed.get("category") not in valid:
        return None
    return GrievanceCategory(parsed["category"]), float(parsed.get("confidence", 0.7))


def categorize(text: str) -> dict:
    """Returns {"category", "confidence", "source"} trying LLM -> ML -> rules."""
    llm_result = _llm_based(text)
    if llm_result:
        category, confidence = llm_result
        return {"category": category, "confidence": round(confidence, 3), "source": "llm"}

    ml_result = _ml_based(text)
    if ml_result:
        category, confidence = ml_result
        return {"category": category, "confidence": round(confidence, 3), "source": "ml_model"}

    category, confidence = _rule_based(text)
    return {"category": category, "confidence": round(confidence, 3), "source": "rule_based"}
