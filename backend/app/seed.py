"""
Seeds DEMO data only — every row created here has is_demo=True (users) so it
can be told apart from real citizen signups at a glance, and demo grievances
are filed by demo accounts for the same reason. Safe to run against a fresh
database. Run:  python -m app.seed

Demo login credentials (printed again at the end of this script):
  Citizen:  demo.citizen@jansamadhan.example / DemoCitizen#2026
  Admin:    demo.admin@jansamadhan.example   / DemoAdmin#2026
"""
import random
from datetime import datetime, timedelta

from app.database import SessionLocal
from app.models import (
    Feedback, Grievance, GrievanceCategory, GrievancePriority, GrievanceStatus,
    StatusHistory, User, UserRole,
)
from app.security import hash_password

DEMO_AREAS = ["Sector 142", "Sector 143", "Sector 135", "Noida Expressway", "Ward 7", "Gandhi Chowk"]

DEMO_COMPLAINTS = [
    ("Overflowing garbage bin", "Garbage has not been collected near the market for 5 days.", GrievanceCategory.GARBAGE),
    ("Pothole causing accidents", "A deep pothole on the main road is damaging vehicles.", GrievanceCategory.POTHOLE),
    ("Blocked drain flooding street", "The drain near the housing society is blocked and overflowing.", GrievanceCategory.DRAINAGE),
    ("No water supply for a week", "Water supply has been cut off in our locality for 7 days.", GrievanceCategory.WATER_SUPPLY),
    ("Streetlight not working", "The streetlight at the corner has been off for 10 nights.", GrievanceCategory.STREETLIGHT),
    ("Frequent power cuts", "Power goes out every evening for 2-3 hours.", GrievanceCategory.ELECTRICITY),
    ("Unhygienic public toilet", "The public toilet block has not been cleaned in days.", GrievanceCategory.SANITATION),
]


def run():
    db = SessionLocal()
    try:
        admin = db.query(User).filter(User.email == "demo.admin@jansamadhan.example").first()
        if not admin:
            admin = User(
                full_name="Demo Admin", email="demo.admin@jansamadhan.example",
                hashed_password=hash_password("DemoAdmin#2026"), role=UserRole.ADMIN, is_demo=True,
            )
            db.add(admin)

        citizen = db.query(User).filter(User.email == "demo.citizen@jansamadhan.example").first()
        if not citizen:
            citizen = User(
                full_name="Demo Citizen", email="demo.citizen@jansamadhan.example",
                hashed_password=hash_password("DemoCitizen#2026"), role=UserRole.CITIZEN, is_demo=True,
            )
            db.add(citizen)

        db.flush()

        existing_demo_grievances = db.query(Grievance).filter(Grievance.citizen_id == citizen.id).count()
        if existing_demo_grievances == 0:
            statuses_cycle = [
                GrievanceStatus.SUBMITTED, GrievanceStatus.ASSIGNED, GrievanceStatus.IN_PROGRESS,
                GrievanceStatus.RESOLVED, GrievanceStatus.RESOLVED, GrievanceStatus.REJECTED,
                GrievanceStatus.IN_PROGRESS,
            ]
            for i, (title, desc, category) in enumerate(DEMO_COMPLAINTS):
                created = datetime.utcnow() - timedelta(days=random.randint(1, 20))
                g = Grievance(
                    citizen_id=citizen.id,
                    assigned_admin_id=admin.id if statuses_cycle[i] != GrievanceStatus.SUBMITTED else None,
                    title=title, description=desc, category=category,
                    category_source="manual", status=statuses_cycle[i],
                    priority=random.choice(list(GrievancePriority)),
                    area_name=random.choice(DEMO_AREAS),
                    latitude=28.58 + random.uniform(-0.02, 0.02),
                    longitude=77.33 + random.uniform(-0.02, 0.02),
                    consent_location=True,
                    created_at=created, updated_at=created,
                )
                db.add(g)
                db.flush()
                db.add(StatusHistory(
                    grievance_id=g.id, changed_by_id=citizen.id,
                    old_status=None, new_status=GrievanceStatus.SUBMITTED.value,
                    note="Grievance submitted (demo data)", created_at=created,
                ))
                if statuses_cycle[i] != GrievanceStatus.SUBMITTED:
                    resolved_at = created + timedelta(days=random.randint(1, 5))
                    db.add(StatusHistory(
                        grievance_id=g.id, changed_by_id=admin.id,
                        old_status=GrievanceStatus.SUBMITTED.value, new_status=statuses_cycle[i].value,
                        note="Demo status progression", created_at=resolved_at,
                    ))
                    g.updated_at = resolved_at
                if statuses_cycle[i] == GrievanceStatus.RESOLVED:
                    g.citizen_confirmed_resolved = True
                    db.add(Feedback(grievance_id=g.id, rating=random.randint(3, 5), comment="Resolved quickly, thanks (demo feedback)."))

        db.commit()
        print("Seed complete.")
        print("Demo citizen login: demo.citizen@jansamadhan.example / DemoCitizen#2026")
        print("Demo admin login:   demo.admin@jansamadhan.example   / DemoAdmin#2026")
    finally:
        db.close()


if __name__ == "__main__":
    run()
