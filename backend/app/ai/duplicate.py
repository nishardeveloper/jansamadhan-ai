"""
Suggests possible duplicate grievances using TF-IDF cosine similarity over
recent open complaints in the same category (and area, when available), plus
geographic distance when both reports have coordinates. This ONLY returns
candidates with a similarity score — it never merges or auto-closes a report.
A human (citizen or admin) must explicitly confirm a duplicate via the
/grievances/{id}/duplicate endpoint.
"""
from math import asin, cos, radians, sin, sqrt
from typing import List, Optional

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from app.models import Grievance, GrievanceStatus

SIMILARITY_THRESHOLD = 0.35
MAX_CANDIDATES = 5
LOOKBACK_LIMIT = 300  # cap how many existing rows we compare against, for performance


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371000.0
    phi1, phi2 = radians(lat1), radians(lat2)
    dphi = radians(lat2 - lat1)
    dlambda = radians(lon2 - lon1)
    a = sin(dphi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(dlambda / 2) ** 2
    return 2 * R * asin(sqrt(a))


def find_duplicate_candidates(
    db: Session,
    new_text: str,
    category,
    area_name: Optional[str],
    latitude: Optional[float],
    longitude: Optional[float],
    exclude_id: Optional[str] = None,
) -> List[dict]:
    query = db.query(Grievance).filter(
        Grievance.category == category,
        Grievance.status.notin_([GrievanceStatus.RESOLVED, GrievanceStatus.REJECTED]),
    )
    if exclude_id:
        query = query.filter(Grievance.id != exclude_id)
    if area_name:
        query = query.filter(Grievance.area_name == area_name)
    candidates = query.order_by(Grievance.created_at.desc()).limit(LOOKBACK_LIMIT).all()

    if not candidates:
        return []

    corpus = [f"{g.title} {g.description}" for g in candidates]
    corpus.append(new_text)

    vectorizer = TfidfVectorizer(stop_words="english")
    try:
        tfidf = vectorizer.fit_transform(corpus)
    except ValueError:
        return []  # e.g. corpus was all stop-words/empty

    sims = cosine_similarity(tfidf[-1], tfidf[:-1]).flatten()

    results = []
    for g, sim in zip(candidates, sims):
        if sim < SIMILARITY_THRESHOLD:
            continue
        distance_m = None
        if latitude is not None and longitude is not None and g.latitude is not None and g.longitude is not None:
            distance_m = round(_haversine_meters(latitude, longitude, g.latitude, g.longitude), 1)
        results.append({
            "grievance_id": g.id,
            "complaint_id": g.complaint_id,
            "title": g.title,
            "similarity": round(float(sim), 3),
            "distance_meters": distance_m,
        })

    results.sort(key=lambda r: r["similarity"], reverse=True)
    return results[:MAX_CANDIDATES]
