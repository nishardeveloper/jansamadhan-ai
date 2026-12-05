from fastapi import APIRouter, Depends

from app.ai.drafting import draft_complaint
from app.ai.rag import answer_question
from app.deps import get_current_user
from app.models import User
from app.schemas import (
    ComplaintDraftRequest, ComplaintDraftResponse, RagQueryRequest, RagQueryResponse,
)

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/draft-complaint", response_model=ComplaintDraftResponse)
def draft_complaint_endpoint(payload: ComplaintDraftRequest, _user: User = Depends(get_current_user)):
    result = draft_complaint(payload.raw_text, payload.target_language)
    return ComplaintDraftResponse(**result)


@router.post("/ask", response_model=RagQueryResponse)
def ask_endpoint(payload: RagQueryRequest, _user: User = Depends(get_current_user)):
    result = answer_question(payload.question)
    return RagQueryResponse(**result)
