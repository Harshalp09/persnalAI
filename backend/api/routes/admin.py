from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from backend.api.deps import get_current_user
from backend.core.config import get_settings
from backend.db.session import get_db
from backend.models.user import User, InteractionHistory

router = APIRouter(prefix="/api/admin", tags=["admin"])

def require_admin(user: User):
    if user.email.lower() not in get_settings().admins:
        raise HTTPException(status_code=403, detail="Administrator access is not enabled for this account")
    return user

@router.get("/overview")
def overview(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_admin(user)
    users = db.scalar(select(func.count(User.id))) or 0
    interactions = db.scalar(select(func.count(InteractionHistory.id))) or 0
    operations = db.execute(select(InteractionHistory.operation, func.count(InteractionHistory.id)).group_by(InteractionHistory.operation)).all()
    return {"users": users, "saved_interactions": interactions,
            "operations": [{"name": name, "count": count} for name, count in operations],
            "privacy_note": "Analytics are aggregated. Message contents are not exposed in this dashboard."}

@router.get("/users")
def user_list(limit: int = 50, offset: int = 0, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_admin(user)
    limit = max(1, min(limit, 100)); offset = max(0, offset)
    rows = db.scalars(select(User).order_by(User.created_at.desc()).offset(offset).limit(limit)).all()
    return [{"id": row.id, "name": row.name, "email": row.email, "active": row.is_active,
             "created_at": row.created_at.isoformat() if row.created_at else None} for row in rows]
