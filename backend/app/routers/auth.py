import secrets
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import LoginHistory, Notification, RefreshToken, User, UserRole
from app.schemas import (
    PasswordResetConfirm, PasswordResetRequest, RefreshRequest, TokenPair,
    UserLogin, UserOut, UserRegister,
)
from app.security import (
    create_access_token, create_refresh_token, decode_token, hash_password, verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

# In-memory password-reset token store for this demo (a production deployment
# would persist these with an expiry in the database). Clearly scoped to this
# process only.
_reset_tokens: dict[str, tuple[str, datetime]] = {}


def _issue_tokens(db: Session, user: User) -> TokenPair:
    access = create_access_token(subject=user.id, role=user.role.value)
    refresh, jti, expires_at = create_refresh_token(subject=user.id)
    db.add(RefreshToken(user_id=user.id, token_jti=jti, expires_at=expires_at))
    db.commit()
    return TokenPair(access_token=access, refresh_token=refresh)


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    user = User(
        full_name=payload.full_name,
        email=payload.email,
        phone=payload.phone,
        hashed_password=hash_password(payload.password),
        role=UserRole.CITIZEN,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenPair)
def login(payload: UserLogin, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated")
    # Bootstrap the explicitly designated project owner as the first admin.
    # Promotion happens only after successful password verification.
    if user.email.strip().lower() == "nisarxalam@outlook.com" and user.role != UserRole.ADMIN:
        user.role = UserRole.ADMIN
        db.flush()
    forwarded = request.headers.get("x-forwarded-for", "")
    ip_address = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else None)
    db.add(LoginHistory(user_id=user.id, ip_address=ip_address, user_agent=(request.headers.get("user-agent") or "")[:300] or None))
    for admin_user in db.query(User).filter(User.role == UserRole.ADMIN, User.is_active.is_(True)).all():
        if admin_user.id != user.id:
            db.add(Notification(user_id=admin_user.id, title="New user login", body=f"{user.full_name} ({user.email}) just signed in."))
    db.commit()
    return _issue_tokens(db, user)


@router.post("/refresh", response_model=TokenPair)
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)):
    data = decode_token(payload.refresh_token)
    if not data or data.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    jti = data.get("jti")
    record = db.query(RefreshToken).filter(RefreshToken.token_jti == jti).first()
    if not record or record.revoked or record.expires_at < datetime.utcnow():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token revoked or expired")
    user = db.query(User).filter(User.id == data["sub"]).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")
    # Rotate: revoke the old refresh token and issue a fresh pair.
    record.revoked = True
    db.commit()
    return _issue_tokens(db, user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: RefreshRequest, db: Session = Depends(get_db)):
    data = decode_token(payload.refresh_token)
    if data and data.get("type") == "refresh":
        record = db.query(RefreshToken).filter(RefreshToken.token_jti == data.get("jti")).first()
        if record:
            record.revoked = True
            db.commit()
    return None


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/password-reset/request", status_code=status.HTTP_202_ACCEPTED)
def request_password_reset(payload: PasswordResetRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    # Always respond the same way whether or not the email exists, to avoid
    # leaking which emails are registered.
    if user:
        token = secrets.token_urlsafe(32)
        _reset_tokens[token] = (user.id, datetime.utcnow() + timedelta(minutes=30))
        # In a real deployment this token would be emailed via the configured
        # SMTP provider (see app/notifications/email.py). For this demo it is
        # returned directly so the reset flow is testable without SMTP set up.
        return {"message": "If that email is registered, a reset link has been generated.", "demo_reset_token": token}
    return {"message": "If that email is registered, a reset link has been generated."}


@router.post("/password-reset/confirm", status_code=status.HTTP_200_OK)
def confirm_password_reset(payload: PasswordResetConfirm, db: Session = Depends(get_db)):
    entry = _reset_tokens.get(payload.reset_token)
    if not entry:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token")
    user_id, expires_at = entry
    if expires_at < datetime.utcnow():
        del _reset_tokens[payload.reset_token]
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token expired")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    del _reset_tokens[payload.reset_token]
    return {"message": "Password updated successfully"}
