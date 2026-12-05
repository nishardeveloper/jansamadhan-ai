from fastapi import APIRouter, Depends
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_admin
from app.models import Grievance, GrievanceStatus, StatusHistory, User
from app.schemas import AnalyticsSummary, AreaCount, CategoryCount, StatusCount

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/summary", response_model=AnalyticsSummary)
def summary(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    total = db.query(func.count(Grievance.id)).scalar() or 0
    resolved = db.query(func.count(Grievance.id)).filter(Grievance.status == GrievanceStatus.RESOLVED).scalar() or 0
    open_count = total - resolved

    by_category_rows = (
        db.query(Grievance.category, func.count(Grievance.id)).group_by(Grievance.category).all()
    )
    by_status_rows = (
        db.query(Grievance.status, func.count(Grievance.id)).group_by(Grievance.status).all()
    )
    by_area_rows = (
        db.query(
            func.coalesce(Grievance.area_name, "Unspecified"),
            func.count(Grievance.id),
            func.sum(case((Grievance.status == GrievanceStatus.RESOLVED, 1), else_=0)),
        )
        .group_by(func.coalesce(Grievance.area_name, "Unspecified"))
        .all()
    )

    # Average resolution time: created_at of the grievance to created_at of its
    # first "resolved" status-history row, averaged in hours. Real DB
    # computation, not an invented constant.
    resolved_grievances = db.query(Grievance).filter(Grievance.status == GrievanceStatus.RESOLVED).all()
    durations = []
    for g in resolved_grievances:
        resolved_events = [h for h in g.history if h.new_status == GrievanceStatus.RESOLVED.value]
        if resolved_events:
            first_resolved = min(resolved_events, key=lambda h: h.created_at)
            durations.append((first_resolved.created_at - g.created_at).total_seconds() / 3600.0)
    avg_resolution_hours = round(sum(durations) / len(durations), 2) if durations else None

    is_demo_data_included = db.query(func.count(User.id)).filter(User.is_demo.is_(True)).scalar() > 0

    return AnalyticsSummary(
        total_grievances=total,
        resolved=resolved,
        open=open_count,
        avg_resolution_hours=avg_resolution_hours,
        by_category=[CategoryCount(category=c.value, count=n) for c, n in by_category_rows],
        by_status=[StatusCount(status=s.value, count=n) for s, n in by_status_rows],
        by_area=[
            AreaCount(area_name=area, count=n, resolved=int(res or 0), open=int(n - (res or 0)))
            for area, n, res in by_area_rows
        ],
        is_demo_data_included=is_demo_data_included,
    )
