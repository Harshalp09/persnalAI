from fastapi import APIRouter, Depends
from sqlalchemy import select, desc, delete
from sqlalchemy.orm import Session
from backend.api.deps import get_current_user
from backend.db.session import get_db
from backend.models.user import User, InteractionHistory
router = APIRouter(prefix="/api/history", tags=["history"])
@router.get("")
def list_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(InteractionHistory).where(InteractionHistory.user_id == user.id).order_by(desc(InteractionHistory.created_at)).limit(50)).all()
    return [{"id": r.id, "operation": r.operation, "input_text": r.input_text, "output_text": r.output_text, "created_at": r.created_at.isoformat() if r.created_at else None} for r in rows]
@router.delete("")
def clear_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(delete(InteractionHistory).where(InteractionHistory.user_id == user.id)); db.commit()
    return {"message": "Your history has been deleted"}
