import logging
import smtplib
from email.mime.text import MIMEText

from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Notification, User

logger = logging.getLogger("jansamadhan.notify")
settings = get_settings()


def _smtp_configured() -> bool:
    return bool(settings.SMTP_HOST and settings.SMTP_FROM_ADDRESS)


def _send_email(to_address: str, subject: str, body: str) -> bool:
    if not _smtp_configured():
        return False
    try:
        msg = MIMEText(body)
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM_ADDRESS
        msg["To"] = to_address
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_ADDRESS, [to_address], msg.as_string())
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("Email send failed, continuing with in-app notification only: %s", exc)
        return False


def notify_user(db: Session, user: User, title: str, body: str) -> Notification:
    """Always creates the in-app notification row. Emails only if SMTP is
    configured AND the send succeeds; otherwise email_sent stays False and the
    in-app notification is still the source of truth — nothing is lost."""
    email_sent = _send_email(user.email, title, body) if _smtp_configured() else False
    notification = Notification(user_id=user.id, title=title, body=body, email_sent=email_sent)
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification
