from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_admin
from app.models import Grievance, GrievanceCategory, GrievancePriority, GrievanceStatus, StatusHistory, User, UserRole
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
        q = q.filter((Grievance.title.ilike(like)) | (Grievance.description.ilike(like)) | (Grievance.complaint_id.ilike(like)))
    total = q.count()
    items = q.order_by(Grievance.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return GrievanceListOut(items=[GrievanceOut.model_validate(g) for g in items], total=total, page=page, page_size=page_size)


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
