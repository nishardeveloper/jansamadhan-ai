from typing import Optional
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_admin
from app.models import Grievance, GrievanceCategory, GrievancePriority, GrievanceStatus, LoginHistory, StatusHistory, User, UserRole
from app.notify import notify_user
from app.schemas import (
    AssignUpdate, GrievanceListOut, GrievanceOut, PriorityUpdate, StatusUpdate, UserOut,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])

# Status transitions that make operational sense; prevents e.g. jumping
# straight from "submitted" to "resolved" without ever being worked on.
ALLOWED_TRANSITIONS = {
    GrievanceStatus.SUBMITTED: {GrievanceStatus.ASSIGNED, GrievanceStatus.REJECTED},
    GrievanceStatus.ASSIGNED: {GrievanceStatus.IN_PROGRESS, GrievanceStatus.REJECTED},
    GrievanceStatus.IN_PROGRESS: {GrievanceStatus.RESOLVED, GrievanceStatus.REJECTED},
    GrievanceStatus.RESOLVED: {GrievanceStatus.REOPENED},
    GrievanceStatus.REJECTED: {GrievanceStatus.REOPENED},
    GrievanceStatus.REOPENED: {GrievanceStatus.ASSIGNED, GrievanceStatus.IN_PROGRESS},
}


@router.get("/grievances", response_model=GrievanceListOut)
def list_all_grievances(
    status_filter: Optional[GrievanceStatus] = Query(default=None, alias="status"),
    category: Optional[GrievanceCategory] = Query(default=None),
    priority: Optional[GrievancePriority] = Query(default=None),
    area_name: Optional[str] = Query(default=None),
    assigned_admin_id: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None, max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    q = db.query(Grievance)
    if status_filter:
        q = q.filter(Grievance.status == status_filter)
    if category:
        q = q.filter(Grievance.category == category)
    if priority:
        q = q.filter(Grievance.priority == priority)
    if area_name:
        q = q.filter(Grievance.area_name == area_name)
    if assigned_admin_id:
        q = q.filter(Grievance.assigned_admin_id == assigned_admin_id)
    if search:
        like = f"%{search}%"
        q = q.join(User, Grievance.citizen_id == User.id).filter(
            (Grievance.title.ilike(like)) | (Grievance.description.ilike(like)) |
            (Grievance.complaint_id.ilike(like)) | (User.full_name.ilike(like)) |
            (User.email.ilike(like))
        )
    total = q.count()
    items = q.order_by(Grievance.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return GrievanceListOut(
        items=[GrievanceOut.model_validate(g).model_copy(update={"citizen_name": g.citizen.full_name}) for g in items],
        total=total, page=page, page_size=page_size
    )


@router.get("/grievances/{grievance_id}/evidence")
def grievance_admin_evidence(grievance_id: str, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    """Serve complaint evidence only to authenticated admins; bytes live in Postgres."""
    g = db.query(Grievance).filter(Grievance.id == grievance_id).first()
    if not g:
        raise HTTPException(status_code=404, detail="Grievance not found")
    if not g.consent_image:
        raise HTTPException(status_code=404, detail="No consented photo was attached")
    if not g.image_data:
        raise HTTPException(status_code=404, detail="Photo is unavailable (legacy upload or missing file)")
    return Response(content=bytes(g.image_data), media_type=g.image_content_type or "application/octet-stream",
                    headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"})


@router.get("/grievances/{grievance_id}/details")
def grievance_admin_details(grievance_id: str, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    g = db.query(Grievance).filter(Grievance.id == grievance_id).first()
    if not g:
        raise HTTPException(status_code=404, detail="Grievance not found")
    citizen = g.citizen
    return {
        "id": g.id, "complaint_id": g.complaint_id, "title": g.title, "description": g.description,
        "category": g.category.value, "status": g.status.value, "priority": g.priority.value,
        "created_at": g.created_at, "updated_at": g.updated_at,
        "complainant": {"full_name": citizen.full_name, "email": citizen.email, "phone": g.complaint_phone or citizen.phone},
        "submission_ip": g.submission_ip,
        "location": {"area_name": g.area_name, "address_text": g.address_text, "latitude": g.latitude,
                     "longitude": g.longitude, "consent_given": g.consent_location,
                     "map_url": ("https://www.google.com/maps?q=" + str(g.latitude) + "," + str(g.longitude))
                     if g.latitude is not None and g.longitude is not None and g.consent_location else None},
        "evidence": {"image_path": g.image_path if g.consent_image else None, "image_consent": g.consent_image},
        "timeline": [{"old_status": h.old_status, "new_status": h.new_status, "note": h.note, "created_at": h.created_at}
                     for h in sorted(g.history, key=lambda item: item.created_at)],
        "insights": {"priority": g.priority.value, "category_source": g.category_source,
                     "category_confidence": g.category_confidence, "possible_duplicate": bool(g.possible_duplicate_of),
                     "duplicate_confirmed": g.duplicate_confirmed},
    }


@router.get("/admins", response_model=list[UserOut])
def list_admins(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    return db.query(User).filter(User.role == UserRole.ADMIN, User.is_active.is_(True)).all()


@router.patch("/grievances/{grievance_id}/assign", response_model=GrievanceOut)
def assign_grievance(
    grievance_id: str, payload: AssignUpdate,
    db: Session = Depends(get_db), admin: User = Depends(require_admin),
):
    g = db.query(Grievance).filter(Grievance.id == grievance_id).first()
    if not g:
        raise HTTPException(status_code=404, detail="Grievance not found")
    target = db.query(User).filter(User.id == payload.admin_id, User.role == UserRole.ADMIN).first()
    if not target:
        raise HTTPException(status_code=404, detail="Target admin not found")
    g.assigned_admin_id = target.id
    if g.status == GrievanceStatus.SUBMITTED:
        old = g.status
        g.status = GrievanceStatus.ASSIGNED
        db.add(StatusHistory(
            grievance_id=g.id, changed_by_id=admin.id,
            old_status=old.value, new_status=GrievanceStatus.ASSIGNED.value,
            note=f"Assigned to {target.full_name}",
        ))
    db.commit()
    db.refresh(g)
    notify_user(db, g.citizen, "Complaint assigned", f"Your complaint {g.complaint_id} has been assigned for action.")
    return g


@router.patch("/grievances/{grievance_id}/status", response_model=GrievanceOut)
def update_status(
    grievance_id: str, payload: StatusUpdate,
    db: Session = Depends(get_db), admin: User = Depends(require_admin),
):
    g = db.query(Grievance).filter(Grievance.id == grievance_id).first()
    if not g:
        raise HTTPException(status_code=404, detail="Grievance not found")
    allowed = ALLOWED_TRANSITIONS.get(g.status, set())
    if payload.new_status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Cannot move from '{g.status.value}' to '{payload.new_status.value}'. "
                   f"Allowed next states: {[s.value for s in allowed]}",
        )
    old = g.status
    g.status = payload.new_status
    if payload.new_status == GrievanceStatus.REOPENED:
        g.citizen_confirmed_resolved = False
    db.add(StatusHistory(
        grievance_id=g.id, changed_by_id=admin.id,
        old_status=old.value, new_status=payload.new_status.value, note=payload.note,
    ))
    db.commit()
    db.refresh(g)
    notify_user(
        db, g.citizen, "Complaint status updated",
        f"Your complaint {g.complaint_id} is now '{payload.new_status.value.replace('_', ' ')}'.",
    )
    return g


@router.patch("/grievances/{grievance_id}/priority", response_model=GrievanceOut)
def update_priority(
    grievance_id: str, payload: PriorityUpdate,
    db: Session = Depends(get_db), _admin: User = Depends(require_admin),
):
    g = db.query(Grievance).filter(Grievance.id == grievance_id).first()
    if not g:
        raise HTTPException(status_code=404, detail="Grievance not found")
    g.priority = payload.priority
    db.commit()
    db.refresh(g)
    return g



@router.get("/users")
def list_users(
    search: Optional[str] = Query(default=None, max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    query = db.query(User)
    if search:
        like = f"%{search}%"
        query = query.filter((User.full_name.ilike(like)) | (User.email.ilike(like)))
    total = query.count()
    users = query.order_by(User.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    results = []
    for user in users:
        last_login = db.query(LoginHistory.created_at).filter(LoginHistory.user_id == user.id).order_by(LoginHistory.created_at.desc()).first()
        login_count = db.query(LoginHistory.id).filter(LoginHistory.user_id == user.id).count()
        results.append({
            "id": user.id, "full_name": user.full_name, "email": user.email,
            "role": user.role.value, "is_active": user.is_active,
            "created_at": user.created_at, "last_login": last_login[0] if last_login else None,
            "login_count": login_count,
        })
    return {"items": results, "total": total, "page": page, "page_size": page_size}


@router.get("/login-history")
def list_login_history(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    query = db.query(LoginHistory).order_by(LoginHistory.created_at.desc())
    total = query.count()
    entries = query.offset((page - 1) * page_size).limit(page_size).all()
    return {
        "items": [{
            "id": entry.id, "user_id": entry.user_id,
            "full_name": (db.query(User.full_name).filter(User.id == entry.user_id).scalar()),
            "email": (db.query(User.email).filter(User.id == entry.user_id).scalar()),
            "ip_address": entry.ip_address, "user_agent": entry.user_agent,
            "created_at": entry.created_at,
        } for entry in entries],
        "total": total, "page": page, "page_size": page_size,
    }


@router.patch("/users/{user_id}/active")
def set_user_active(
    user_id: str,
    active: bool = Query(...),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.id == admin.id and not active:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own admin account")
    if target.role == UserRole.ADMIN and not active:
        active_admins = db.query(User).filter(User.role == UserRole.ADMIN, User.is_active.is_(True)).count()
        if active_admins <= 1:
            raise HTTPException(status_code=400, detail="At least one active admin must remain")
    target.is_active = active
    db.commit()
    return {"id": target.id, "is_active": target.is_active}
