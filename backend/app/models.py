import enum
import uuid
from datetime import datetime

from geoalchemy2 import Geometry
from geoalchemy2.elements import WKTElement
from sqlalchemy import (
    Boolean, Column, DateTime, Enum, Float, ForeignKey, Integer, LargeBinary, String, Text, UniqueConstraint, event,
)
from sqlalchemy.orm import relationship

from app.database import Base


def gen_uuid() -> str:
    return str(uuid.uuid4())


def complaint_code() -> str:
    # Human-friendly complaint id, e.g. JS-2026-0F3A91
    return f"JS-{datetime.utcnow().year}-{uuid.uuid4().hex[:6].upper()}"


class UserRole(str, enum.Enum):
    CITIZEN = "citizen"
    ADMIN = "admin"


class GrievanceCategory(str, enum.Enum):
    GARBAGE = "garbage"
    POTHOLE = "pothole"
    DRAINAGE = "drainage"
    WATER_SUPPLY = "water_supply"
    STREETLIGHT = "streetlight"
    ELECTRICITY = "electricity"
    SANITATION = "sanitation"
    OTHER = "other"


class GrievanceStatus(str, enum.Enum):
    SUBMITTED = "submitted"
    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    REJECTED = "rejected"
    REOPENED = "reopened"


class GrievancePriority(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=gen_uuid)
    full_name = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(20), nullable=True)
    hashed_password = Column(String, nullable=False)
    role = Column(Enum(UserRole), default=UserRole.CITIZEN, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    is_demo = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    grievances = relationship("Grievance", back_populates="citizen", foreign_keys="Grievance.citizen_id")


class RefreshToken(Base):
    """Server-side refresh-token registry so tokens can be revoked on logout."""
    __tablename__ = "refresh_tokens"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    token_jti = Column(String, unique=True, index=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    revoked = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class LoginHistory(Base):
    __tablename__ = "login_history"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    ip_address = Column(String(64), nullable=True)
    user_agent = Column(String(300), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    user = relationship("User")


class CommunityPost(Base):
    __tablename__ = "community_posts"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)


class PostLike(Base):
    __tablename__ = "post_likes"
    __table_args__ = (UniqueConstraint("post_id", "user_id", name="uq_post_like_user"),)

    id = Column(String, primary_key=True, default=gen_uuid)
    post_id = Column(String, ForeignKey("community_posts.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class PostComment(Base):
    __tablename__ = "post_comments"

    id = Column(String, primary_key=True, default=gen_uuid)
    post_id = Column(String, ForeignKey("community_posts.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    content = Column(String(1200), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class UserFollow(Base):
    __tablename__ = "user_follows"
    __table_args__ = (UniqueConstraint("follower_id", "following_id", name="uq_user_follow_pair"),)

    id = Column(String, primary_key=True, default=gen_uuid)
    follower_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    following_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class FollowRequest(Base):
    __tablename__ = "follow_requests"
    __table_args__ = (UniqueConstraint("requester_id", "target_id", name="uq_follow_request_pair"),)

    id = Column(String, primary_key=True, default=gen_uuid)
    requester_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    target_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    status = Column(String(20), default="pending", nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class Conversation(Base):
    __tablename__ = "conversations"
    __table_args__ = (UniqueConstraint("participant_one_id", "participant_two_id", name="uq_conversation_pair"),)

    id = Column(String, primary_key=True, default=gen_uuid)
    participant_one_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    participant_two_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class DirectMessage(Base):
    __tablename__ = "direct_messages"

    id = Column(String, primary_key=True, default=gen_uuid)
    conversation_id = Column(String, ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    content = Column(String(4000), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    read_at = Column(DateTime, nullable=True)


class Grievance(Base):
    __tablename__ = "grievances"

    id = Column(String, primary_key=True, default=gen_uuid)
    complaint_id = Column(String(30), unique=True, index=True, default=complaint_code, nullable=False)

    citizen_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    complaint_phone = Column(String(20), nullable=True)
    submission_ip = Column(String(64), nullable=True)
    assigned_admin_id = Column(String, ForeignKey("users.id"), nullable=True, index=True)

    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    language_detected = Column(String(10), default="en", nullable=False)  # 'en' | 'hi' | 'mixed'

    category = Column(Enum(GrievanceCategory), nullable=False)
    category_source = Column(String(20), default="rule_based", nullable=False)  # rule_based | ml_model | llm | manual
    category_confidence = Column(Float, nullable=True)

    status = Column(Enum(GrievanceStatus), default=GrievanceStatus.SUBMITTED, nullable=False, index=True)
    priority = Column(Enum(GrievancePriority), default=GrievancePriority.MEDIUM, nullable=False, index=True)

    area_name = Column(String(150), nullable=True, index=True)  # free-text configurable geography (e.g. ward/locality)
    address_text = Column(String(300), nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    # Real PostGIS geometry column (Postgres only). Kept in sync with lat/lng in application code.
    location_geom = Column(Geometry(geometry_type="POINT", srid=4326), nullable=True)

    image_path = Column(String(300), nullable=True)
    image_data = Column(LargeBinary, nullable=True)
    image_content_type = Column(String(50), nullable=True)
    consent_location = Column(Boolean, default=False, nullable=False)
    consent_image = Column(Boolean, default=False, nullable=False)

    possible_duplicate_of = Column(String, ForeignKey("grievances.id"), nullable=True)
    duplicate_confirmed = Column(Boolean, default=False, nullable=False)

    citizen_confirmed_resolved = Column(Boolean, default=False, nullable=False)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    citizen = relationship("User", back_populates="grievances", foreign_keys=[citizen_id])
    history = relationship("StatusHistory", back_populates="grievance", cascade="all, delete-orphan")
    feedback = relationship("Feedback", back_populates="grievance", uselist=False, cascade="all, delete-orphan")


@event.listens_for(Grievance, "before_insert")
@event.listens_for(Grievance, "before_update")
def _sync_location_geom(mapper, connection, target: "Grievance") -> None:
    """
    Keeps location_geom (the real PostGIS geometry column, used by the
    /grievances/nearby spatial query) in sync with latitude/longitude
    whenever a Grievance row is written — through ANY code path (the API,
    the seed script, a future admin tool, etc.), not just the one endpoint
    that originally set it. A bug surfaced during QA where seeded demo rows
    had lat/lng but a NULL location_geom, so /nearby silently found nothing
    for them; centralizing the sync here at the model level means it can't
    drift out of sync again by a future caller forgetting to repeat the
    WKTElement(...) line.
    """
    if target.latitude is not None and target.longitude is not None and connection.dialect.name == "postgresql":
        target.location_geom = WKTElement(f"POINT({target.longitude} {target.latitude})", srid=4326)
    elif target.latitude is None or target.longitude is None:
        target.location_geom = None


class StatusHistory(Base):
    __tablename__ = "status_history"

    id = Column(String, primary_key=True, default=gen_uuid)
    grievance_id = Column(String, ForeignKey("grievances.id"), nullable=False, index=True)
    changed_by_id = Column(String, ForeignKey("users.id"), nullable=True)
    old_status = Column(String(30), nullable=True)
    new_status = Column(String(30), nullable=False)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    grievance = relationship("Grievance", back_populates="history")


class Feedback(Base):
    __tablename__ = "feedback"

    id = Column(String, primary_key=True, default=gen_uuid)
    grievance_id = Column(String, ForeignKey("grievances.id"), unique=True, nullable=False)
    rating = Column(Integer, nullable=False)  # 1-5
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    grievance = relationship("Grievance", back_populates="feedback")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    email_sent = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
