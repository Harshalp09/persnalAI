from fastapi import APIRouter, Depends, HTTPException, status, Request
from backend.core.limiter import limiter
from sqlalchemy.orm import Session
from sqlalchemy import select
from backend.db.session import get_db
from backend.models.user import User, UserPreference
from backend.schemas.auth import RegisterRequest, LoginRequest, TokenResponse, UserResponse
from backend.core.security import hash_password, verify_password, create_access_token

router = APIRouter(prefix="/api/auth", tags=["authentication"])
@router.post("/register", response_model=TokenResponse, status_code=201)
@limiter.limit("5/minute")
def register(request: Request, payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    user = User(name=payload.name.strip(), email=email, password_hash=hash_password(payload.password))
    db.add(user); db.flush()
    db.add(UserPreference(user_id=user.id)); db.commit(); db.refresh(user)
    return TokenResponse(access_token=create_access_token(str(user.id)), user=UserResponse.model_validate(user))

@router.post("/login", response_model=TokenResponse)
@limiter.limit("8/minute")
def login(request: Request, payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account disabled")
    return TokenResponse(access_token=create_access_token(str(user.id)), user=UserResponse.model_validate(user))
