from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field, ConfigDict

from app.models import GrievanceCategory, GrievancePriority, GrievanceStatus, UserRole


# ---------- Auth ----------
class UserRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=20)
    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    reset_token: str
    new_password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    full_name: str
    email: EmailStr
    phone: Optional[str]
    role: UserRole
    is_demo: bool
    created_at: datetime


# ---------- Grievances ----------
class GrievanceCreate(BaseModel):
    title: str = Field(min_length=4, max_length=200)
    description: str = Field(min_length=10, max_length=4000)
    category: Optional[GrievanceCategory] = None  # if omitted, AI suggests one
    area_name: Optional[str] = Field(default=None, max_length=150)
    address_text: Optional[str] = Field(default=None, max_length=300)
    latitude: Optional[float] = Field(default=None, ge=-90, le=90)
    longitude: Optional[float] = Field(default=None, ge=-180, le=180)
    consent_location: bool = False
    consent_image: bool = False


class StatusHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    old_status: Optional[str]
    new_status: str
    note: Optional[str]
    created_at: datetime


class FeedbackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    rating: int
    comment: Optional[str]
    created_at: datetime


class DuplicateCandidateOut(BaseModel):
    complaint_id: str
    title: str
    similarity: float
    distance_meters: Optional[float] = None


class GrievanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    citizen_name: Optional[str] = None
    complaint_id: str
    title: str
    description: str
    language_detected: str
    category: GrievanceCategory
    category_source: str
    category_confidence: Optional[float]
    status: GrievanceStatus
    priority: GrievancePriority
    area_name: Optional[str]
    address_text: Optional[str]
    latitude: Optional[float]
    longitude: Optional[float]
    image_path: Optional[str]
    duplicate_confirmed: bool
    citizen_confirmed_resolved: bool
    created_at: datetime
    updated_at: datetime


class GrievanceDetailOut(GrievanceOut):
    history: List[StatusHistoryOut] = []
    feedback: Optional[FeedbackOut] = None
    duplicate_candidates: List[DuplicateCandidateOut] = []


class GrievanceListOut(BaseModel):
    items: List[GrievanceOut]
    total: int
    page: int
    page_size: int


class StatusUpdate(BaseModel):
    new_status: GrievanceStatus
    note: Optional[str] = Field(default=None, max_length=1000)


class PriorityUpdate(BaseModel):
    priority: GrievancePriority


class AssignUpdate(BaseModel):
    admin_id: str


class DuplicateConfirm(BaseModel):
    confirmed: bool


class FeedbackCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = Field(default=None, max_length=1000)


# ---------- AI ----------
class ComplaintDraftRequest(BaseModel):
    raw_text: str = Field(min_length=3, max_length=4000)
    target_language: Optional[str] = Field(default=None, pattern="^(en|hi)$")


class ComplaintDraftResponse(BaseModel):
    drafted_text: str
    detected_language: str
    suggested_category: GrievanceCategory
    category_confidence: float
    category_source: str  # "llm" | "ml_model" | "rule_based"
    used_llm: bool
    notes: str


class RagQueryRequest(BaseModel):
    question: str = Field(min_length=3, max_length=500)


class RagQueryResponse(BaseModel):
    answer: str
    source_title: Optional[str]
    source_snippet: Optional[str]
    used_llm: bool
    disclaimer: str


# ---------- Analytics ----------
class CategoryCount(BaseModel):
    category: str
    count: int


class StatusCount(BaseModel):
    status: str
    count: int


class AreaCount(BaseModel):
    area_name: str
    count: int
    resolved: int
    open: int


class AnalyticsSummary(BaseModel):
    total_grievances: int
    resolved: int
    open: int
    avg_resolution_hours: Optional[float]
    by_category: List[CategoryCount]
    by_status: List[StatusCount]
    by_area: List[AreaCount]
    is_demo_data_included: bool


# ---------- Notifications ----------
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    title: str
    body: str
    is_read: bool
    created_at: datetime
