from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from backend.api.deps import get_current_user
from backend.db.session import get_db
from backend.models.user import User, UserPreference, InteractionHistory
from backend.core.security import verify_password, hash_password
from sqlalchemy import func, select, desc
from datetime import datetime, timezone
router=APIRouter(prefix="/api/profile",tags=["profile"])
class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)

class AccountDelete(BaseModel):
    password: str = Field(min_length=1, max_length=128)

class PreferenceUpdate(BaseModel):
    preferred_language:str=Field(pattern="^(en|mr|hi|kn|te)$")
    voice_agent:str=Field(pattern="^(friendly|energetic|wise)$")
    speech_speed:float=Field(ge=0.7,le=1.4)
    communication_style:str=Field(pattern="^(simple|balanced|detailed)$")
@router.get("/me")
def me(user:User=Depends(get_current_user)): return {"id":user.id,"name":user.name,"email":user.email}
@router.get("/preferences")
def get_preferences(user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=db.get(UserPreference,user.id)
    if not p:
        p=UserPreference(user_id=user.id);db.add(p);db.commit();db.refresh(p)
    return {"preferred_language":p.preferred_language,"voice_agent":p.voice_agent,"speech_speed":float(p.speech_speed),"communication_style":p.communication_style}
@router.put("/preferences")
def update_preferences(payload:PreferenceUpdate,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    p=db.get(UserPreference,user.id)
    if not p:p=UserPreference(user_id=user.id);db.add(p)
    for key,value in payload.model_dump().items():setattr(p,key,value)
    db.commit();return {"message":"Preferences saved",**payload.model_dump()}
@router.put("/password")
def change_password(payload: PasswordChange, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=400, detail="Choose a different new password")
    user.password_hash = hash_password(payload.new_password)
    user.password_changed_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    return {"message": "Password changed. All previously issued access tokens are now invalid."}

@router.get("/export")
def export_account_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = db.get(UserPreference, user.id)
    rows = db.scalars(select(InteractionHistory).where(InteractionHistory.user_id == user.id).order_by(desc(InteractionHistory.created_at)).limit(500)).all()
    return {
        "account": {"id": user.id, "name": user.name, "email": user.email, "created_at": user.created_at.isoformat() if user.created_at else None},
        "preferences": None if not p else {"preferred_language": p.preferred_language, "voice_agent": p.voice_agent, "speech_speed": float(p.speech_speed), "communication_style": p.communication_style},
        "history": [{"operation": r.operation, "input_text": r.input_text, "output_text": r.output_text, "created_at": r.created_at.isoformat() if r.created_at else None} for r in rows],
        "notice": "Export includes up to the 500 most recent saved interactions."
    }

@router.delete("/account")
def delete_account(payload: AccountDelete, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=400, detail="Password confirmation failed")
    db.delete(user)
    db.commit()
    return {"message": "Account and associated saved data deleted"}
