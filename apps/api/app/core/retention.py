from datetime import datetime, timedelta, timezone

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models import TriageSession


def purge_triage(db: Session, days: int | None = None) -> int:
    """Delete triage records older than the retention period. A period of 0 or less keeps everything."""
    days = Settings().triage_retention_days if days is None else days
    if days <= 0:
        return 0
    cutoff = datetime.now(timezone.utc) - timedelta(days=days)
    count = db.execute(delete(TriageSession).where(TriageSession.created_at < cutoff)).rowcount
    db.commit()
    return count
