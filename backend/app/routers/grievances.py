import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from geoalchemy2.elements import WKTElement  # still used by the /nearby query point
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.ai.classifier import categorize
from app.ai.cv import analyze_image
from app.ai.duplicate import find_duplicate_candidates
from app.ai.language import detect_language
from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import (
    Feedback, Grievance, GrievanceCategory, GrievancePriority, GrievanceStatus,
    StatusHistory, User,
)
from app.notify import notify_user
from app.schemas import (
    DuplicateCandidateOut, DuplicateConfirm, FeedbackCreate, FeedbackOut,
    GrievanceDetailOut, GrievanceListOut, GrievanceOut, StatusHistoryOut,
)

router = APIRouter(prefix="/api/grievances", tags=["grievances"])
settings = get_settings()


def _save_upload(file: UploadFile) -> str:
    if file.content_type not in settings.allowed_image_type_list:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported image type '{file.content_type}'. Allowed: {settings.allowed_image_type_list}",
        )
    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)
    ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}[file.content_type]
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = upload_dir / filename
    contents = file.file.read(settings.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    if len(contents) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image exceeds the {settings.MAX_UPLOAD_MB}MB limit",
        )
    dest.write_bytes(contents)
    return str(dest), contents


def _to_detail(g: Grievance, duplicates=None) -> GrievanceDetailOut:
    base = GrievanceOut.model_validate(g)
    history = [StatusHistoryOut.model_validate(h) for h in sorted(g.history, key=lambda h: h.created_at)]
    feedback = FeedbackOut.model_validate(g.feedback) if g.feedback else None
    return GrievanceDetailOut(
        **base.model_dump(),
        history=history,
        feedback=feedback,
        duplicate_candidates=duplicates or [],
    )


@router.post("", response_model=GrievanceDetailOut, status_code=status.HTTP_201_CREATED)
def create_grievance(
    request: Request,
    title: str = Form(..., min_length=4, max_length=200),
    phone: str = Form(..., min_length=7, max_length=20),
    description: str = Form(..., min_length=10, max_length=4000),
    category: Optional[GrievanceCategory] = Form(default=None),
    area_name: Optional[str] = Form(default=None),
    address_text: Optional[str] = Form(default=None),
    latitude: Optional[float] = Form(default=None),
    longitude: Optional[float] = Form(default=None),
    consent_location: bool = Form(default=False),
    consent_image: bool = Form(default=False),
    image: Optional[UploadFile] = File(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    phone = phone.strip()
    if not phone.replace("+", "").replace("-", "").replace(" ", "").isdigit():
        raise HTTPException(status_code=422, detail="Enter a valid contact phone number")
    if latitude is not None and not (-90 <= latitude <= 90):
        raise HTTPException(status_code=422, detail="latitude must be between -90 and 90")
    if longitude is not None and not (-180 <= longitude <= 180):
        raise HTTPException(status_code=422, detail="longitude must be between -180 and 180")
    if (latitude is not None or longitude is not None) and not consent_location:
        raise HTTPException(status_code=422, detail="consent_location must be true to attach a location")

    image_path = None
    image_data = None
    image_content_type = None
    cv_result = None
    if image is not None:
        if not consent_image:
            raise HTTPException(status_code=422, detail="consent_image must be true to attach a photo")
        image_path, contents = _save_upload(image)
        image_data = contents
        image_content_type = image.content_type
        cv_result = analyze_image(contents, image.content_type)

    language = detect_language(f"{title} {description}")

    if category is not None:
        resolved_category = category
        category_source = "manual"
        category_confidence = None
    else:
        result = categorize(f"{title} {description}")
        resolved_category = result["category"]
        category_source = result["source"]
        category_confidence = result["confidence"]

    # location_geom (the PostGIS column used by /grievances/nearby) is kept in
    # sync automatically by a before_insert/before_update event listener on
    # the Grievance model — see app/models.py — so it never needs to be set
    # here directly, and can't drift out of sync with latitude/longitude.
    grievance = Grievance(
        citizen_id=current_user.id,
        complaint_phone=phone,
        submission_ip=request.client.host if request.client else None,
        title=title,
        description=description,
        language_detected=language,
        category=resolved_category,
        category_source=category_source,
        category_confidence=category_confidence,
        area_name=area_name,
        address_text=address_text,
        latitude=latitude,
        longitude=longitude,
        image_path=image_path,
        image_data=image_data,
        image_content_type=image_content_type,
        consent_location=consent_location,
        consent_image=consent_image,
    )
    db.add(grievance)
    db.flush()  # get grievance.id before using it to search for duplicates / history

    db.add(StatusHistory(
        grievance_id=grievance.id,
        changed_by_id=current_user.id,
        old_status=None,
        new_status=GrievanceStatus.SUBMITTED.value,
        note="Grievance submitted",
    ))

    duplicates_raw = find_duplicate_candidates(
        db, f"{title} {description}", resolved_category, area_name, latitude, longitude, exclude_id=grievance.id,
    )

    db.commit()
    db.refresh(grievance)

    notify_user(
        db, current_user,
        title="Grievance submitted",
        body=f"Your complaint {grievance.complaint_id} has been submitted and is awaiting review.",
    )

    duplicates = [
        DuplicateCandidateOut(
            complaint_id=d["complaint_id"], title=d["title"],
            similarity=d["similarity"], distance_meters=d["distance_meters"],
        ) for d in duplicates_raw
    ]
    return _to_detail(grievance, duplicates)


@router.get("/mine", response_model=GrievanceListOut)
def list_my_grievances(
    status_filter: Optional[GrievanceStatus] = Query(default=None, alias="status"),
    category: Optional[GrievanceCategory] = Query(default=None),
    search: Optional[str] = Query(default=None, max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Grievance).filter(Grievance.citizen_id == current_user.id)
    if status_filter:
        q = q.filter(Grievance.status == status_filter)
    if category:
        q = q.filter(Grievance.category == category)
    if search:
        like = f"%{search}%"
        q = q.filter((Grievance.title.ilike(like)) | (Grievance.description.ilike(like)))
    total = q.count()
    items = (
        q.order_by(Grievance.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return GrievanceListOut(
        items=[GrievanceOut.model_validate(g) for g in items],
        total=total, page=page, page_size=page_size,
    )


def _get_owned_or_admin(grievance_id: str, current_user: User, db: Session) -> Grievance:
    g = db.query(Grievance).filter(Grievance.id == grievance_id).first()
    if not g:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Grievance not found")
    if g.citizen_id != current_user.id and current_user.role.value != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not your grievance")
    return g


@router.get("/nearby", response_model=list[GrievanceOut])
def grievances_nearby(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius_m: float = Query(default=500, gt=0, le=20000),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Real PostGIS spatial query: complaints within radius_m metres of a point,
    using ST_DWithin on a geography cast (accurate metre-based distance)."""
    if db.bind.dialect.name != "postgresql":
        raise HTTPException(status_code=501, detail="Spatial search requires PostgreSQL + PostGIS")
    point = WKTElement(f"POINT({lng} {lat})", srid=4326)
    results = (
        db.query(Grievance)
        .filter(Grievance.location_geom.isnot(None))
        .filter(func.ST_DWithin(
            func.cast(Grievance.location_geom, type_=Grievance.location_geom.type),
            func.cast(point, type_=Grievance.location_geom.type),
            radius_m,
            True,  # use_spheroid, i.e. geography-accurate distance
        ))
        .limit(200)
        .all()
    )
    return [GrievanceOut.model_validate(g) for g in results]


@router.get("/{grievance_id}", response_model=GrievanceDetailOut)
def get_grievance(grievance_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    g = _get_owned_or_admin(grievance_id, current_user, db)
    return _to_detail(g)


@router.patch("/{grievance_id}/duplicate", response_model=GrievanceOut)
def confirm_duplicate(
    grievance_id: str, payload: DuplicateConfirm,
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    g = _get_owned_or_admin(grievance_id, current_user, db)
    g.duplicate_confirmed = payload.confirmed
    db.commit()
    db.refresh(g)
    return g


@router.post("/{grievance_id}/feedback", response_model=FeedbackOut, status_code=status.HTTP_201_CREATED)
def submit_feedback(
    grievance_id: str, payload: FeedbackCreate,
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    g = _get_owned_or_admin(grievance_id, current_user, db)
    if g.citizen_id != current_user.id:
        raise HTTPException(status_code=403, detail="Only the citizen who filed this complaint can give feedback")
    if g.status != GrievanceStatus.RESOLVED:
        raise HTTPException(status_code=422, detail="Feedback can only be submitted once a complaint is resolved")
    if g.feedback:
        raise HTTPException(status_code=409, detail="Feedback already submitted for this complaint")
    feedback = Feedback(grievance_id=g.id, rating=payload.rating, comment=payload.comment)
    g.citizen_confirmed_resolved = True
    db.add(feedback)
    db.commit()
    db.refresh(feedback)
    return feedback
