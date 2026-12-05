from app.ai import classifier, cv, llm_client, rag
from app.ai.language import detect_language
from app.models import GrievanceCategory


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}


def test_llm_not_configured_by_default():
    # Critical for the "works without an LLM key" requirement: in this test
    # environment no LLM_API_KEY/BASE_URL/MODEL are set, so is_configured()
    # must be False and callers must fall back automatically.
    assert llm_client.is_configured() is False


def test_categorize_uses_ml_or_rule_fallback_without_llm():
    result = classifier.categorize("Garbage has been piling up near the market for days.")
    assert result["source"] in ("ml_model", "rule_based")
    assert result["category"] in list(GrievanceCategory)
    assert 0.0 <= result["confidence"] <= 1.0


def test_rule_based_fallback_handles_unknown_text():
    category, confidence = classifier._rule_based("asdkjasd qwoieuqwoiuasd")
    assert category == GrievanceCategory.OTHER
    assert confidence < 0.5


def test_language_detection_english_vs_hindi():
    assert detect_language("There is no water supply in our area") == "en"
    assert detect_language("हमारे क्षेत्र में पानी की आपूर्ति नहीं है") == "hi"


def test_cv_not_configured_returns_honest_fallback():
    assert cv.is_configured() is False
    result = cv.analyze_image(b"fake-bytes", "image/jpeg")
    assert result["analyzed"] is False
    assert result["labels"] == []
    assert "not configured" in result["message"]


def test_draft_complaint_endpoint_falls_back_without_llm(client, citizen_token):
    r = client.post(
        "/api/ai/draft-complaint",
        headers=auth_header(citizen_token),
        json={"raw_text": "no water supply here for many days very bad"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["used_llm"] is False
    assert "water" in body["drafted_text"].lower() or "Complaint:" in body["drafted_text"]
    assert body["suggested_category"] == "water_supply"


def test_rag_ask_returns_curated_answer_without_llm(client, citizen_token):
    r = client.post("/api/ai/ask", headers=auth_header(citizen_token), json={"question": "What happens after I submit a complaint?"})
    assert r.status_code == 200
    body = r.json()
    assert body["used_llm"] is False
    assert body["source_title"] is not None
    assert "demo" in body["disclaimer"].lower()


def test_rag_ask_unknown_question_says_so_honestly(client, citizen_token):
    r = client.post("/api/ai/ask", headers=auth_header(citizen_token), json={"question": "zzzz unrelated nonsense xkcd"})
    assert r.status_code == 200
    body = r.json()
    assert body["source_title"] is None
    assert "don't have" in body["answer"].lower()
