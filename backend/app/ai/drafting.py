from app.ai import llm_client
from app.ai.classifier import categorize
from app.ai.language import detect_language

_TEMPLATES = {
    "en": "Complaint: {text}\n\nRequesting the concerned department to inspect and resolve this at the earliest.",
    "hi": "शिकायत: {text}\n\nसंबंधित विभाग से अनुरोध है कि जल्द से जल्द निरीक्षण कर इसका समाधान करें।",
}


def draft_complaint(raw_text: str, target_language: str | None = None) -> dict:
    detected = detect_language(raw_text)
    lang = target_language or (detected if detected in ("en", "hi") else "en")

    category_result = categorize(raw_text)

    llm_text = None
    if llm_client.is_configured():
        system = (
            "Rewrite the citizen's raw complaint into one clear, polite, factual paragraph "
            f"in {'Hindi' if lang == 'hi' else 'English'}. Do not add facts the citizen did not "
            "state, do not claim the complaint has been forwarded anywhere, and do not invent a "
            "department name."
        )
        llm_text = llm_client.chat_completion(system, raw_text)

    if llm_text:
        drafted = llm_text
        used_llm = True
        notes = "Drafted with the configured LLM provider."
    else:
        drafted = _TEMPLATES[lang].format(text=raw_text.strip())
        used_llm = False
        notes = (
            "LLM not configured or unavailable — used a deterministic bilingual template "
            "instead of fabricating a drafted paragraph."
        )

    return {
        "drafted_text": drafted,
        "detected_language": detected,
        "suggested_category": category_result["category"],
        "category_confidence": category_result["confidence"],
        "category_source": category_result["source"],
        "used_llm": used_llm,
        "notes": notes,
    }
