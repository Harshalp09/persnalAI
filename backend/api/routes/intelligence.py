from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field
from backend.api.deps import get_current_user
from backend.models.user import User
from backend.core.limiter import limiter
from backend.services.intelligence import classify_text, detect_language_hint

router = APIRouter(prefix="/api/intelligence", tags=["smart intelligence"])
class InspectRequest(BaseModel):
    text: str = Field(max_length=12000)

@router.post("/classify")
@limiter.limit("60/minute")
def classify(request: Request, payload: InspectRequest, user: User = Depends(get_current_user)):
    return classify_text(payload.text)

@router.post("/detect-language")
@limiter.limit("60/minute")
def detect_language(request: Request, payload: InspectRequest, user: User = Depends(get_current_user)):
    return detect_language_hint(payload.text)

@router.get("/languages")
def languages():
    return [{"code":"en","name":"English"},{"code":"mr","name":"Marathi"},{"code":"hi","name":"Hindi"},{"code":"kn","name":"Kannada"},{"code":"te","name":"Telugu"}]
