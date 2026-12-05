"""
Minimal retrieval-augmented answering over a small, curated, CLEARLY-LABELED
demo knowledge base (app/ai/knowledge_base.json). This is example civic
guidance bundled with the demo, not a live official government feed — every
answer carries a disclaimer saying so.

Retrieval: TF-IDF cosine similarity (no external vector DB needed for this
dataset size). Synthesis: if an LLM is configured, it is asked to answer
*using only* the retrieved snippet; if not configured (or the LLM call
fails), the raw retrieved snippet is returned directly instead of a
fabricated answer.
"""
import json
from pathlib import Path
from typing import Optional

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.ai import llm_client

KB_PATH = Path(__file__).parent / "knowledge_base.json"
_kb_cache = None
_vectorizer = None
_doc_vectors = None

DISCLAIMER = (
    "This answer is based on example guidance bundled with this demo deployment, "
    "not a live official government feed."
)


def _load_kb():
    global _kb_cache, _vectorizer, _doc_vectors
    if _kb_cache is None:
        _kb_cache = json.loads(KB_PATH.read_text(encoding="utf-8"))
        corpus = [f"{d['title']} {d['text']}" for d in _kb_cache]
        _vectorizer = TfidfVectorizer(stop_words="english")
        _doc_vectors = _vectorizer.fit_transform(corpus)
    return _kb_cache


def _retrieve(question: str) -> Optional[dict]:
    kb = _load_kb()
    q_vec = _vectorizer.transform([question])
    sims = cosine_similarity(q_vec, _doc_vectors).flatten()
    best_idx = sims.argmax()
    if sims[best_idx] < 0.05:
        return None
    return kb[best_idx]


def answer_question(question: str) -> dict:
    doc = _retrieve(question)
    if not doc:
        return {
            "answer": "I don't have example guidance covering that in this demo's knowledge base.",
            "source_title": None,
            "source_snippet": None,
            "used_llm": False,
            "disclaimer": DISCLAIMER,
        }

    if llm_client.is_configured():
        system = (
            "Answer the citizen's question using ONLY the provided context. "
            "If the context does not answer it, say you don't have that information. "
            "Do not invent facts, department names, or timelines not present in the context."
        )
        user = f"Context:\n{doc['text']}\n\nQuestion: {question}"
        llm_answer = llm_client.chat_completion(system, user)
        if llm_answer:
            return {
                "answer": llm_answer,
                "source_title": doc["title"],
                "source_snippet": doc["text"][:200],
                "used_llm": True,
                "disclaimer": DISCLAIMER,
            }

    # Fallback: return the retrieved snippet itself rather than fabricating prose.
    return {
        "answer": doc["text"],
        "source_title": doc["title"],
        "source_snippet": doc["text"][:200],
        "used_llm": False,
        "disclaimer": DISCLAIMER,
    }
