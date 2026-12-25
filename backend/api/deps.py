from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from backend.db.session import get_db
from backend.core.security import decode_access_token_claims
from datetime import datetime, timezone
from backend.models.user import User

bearer = HTTPBearer(auto_error=False)
def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> User:
    if not credentials:
        raise HTTPException(status_code=401, detail="Authentication required")
    claims = decode_access_token_claims(credentials.credentials)
    subject = str(claims.get("sub", "")) if claims else ""
    if not subject.isdigit():
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.get(User, int(subject))
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User account unavailable")
    if user.password_changed_at:
        changed = user.password_changed_at
        if changed.tzinfo is None:
            changed = changed.replace(tzinfo=timezone.utc)
        if int(claims.get("iat", 0)) <= int(changed.timestamp()):
            raise HTTPException(status_code=401, detail="Session expired after a security change. Please sign in again.")
    return user
