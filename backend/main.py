from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from backend.core.config import get_settings
from backend.core.limiter import limiter
from backend.db.session import Base, engine
from backend.models import User, UserPreference, InteractionHistory
from backend.api.routes import auth, profile, ai, history, documents, intelligence, admin
settings=get_settings()
@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.environment != "production": Base.metadata.create_all(bind=engine)
    yield
app=FastAPI(title=settings.app_name,version="2.0.0",docs_url="/docs" if settings.docs_enabled and settings.environment!="production" else None,redoc_url=None, lifespan=lifespan)
app.state.limiter=limiter
app.add_exception_handler(RateLimitExceeded,_rate_limit_exceeded_handler)
app.add_middleware(CORSMiddleware,allow_origins=settings.allowed_origins,allow_credentials=False,allow_methods=["GET","POST","PUT","DELETE"],allow_headers=["Authorization","Content-Type"])
if settings.environment=="production": app.add_middleware(TrustedHostMiddleware,allowed_hosts=settings.hosts)
@app.middleware("http")
async def security_headers(request:Request,call_next):
    length=request.headers.get("content-length")
    if length and length.isdigit() and int(length)>settings.max_request_bytes+settings.max_upload_bytes:
        return JSONResponse(status_code=413,content={"detail":"Request too large"})
    response=await call_next(request)
    response.headers.update({"Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://api.openai.com; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"strict-origin-when-cross-origin","Permissions-Policy":"camera=(), microphone=(self), geolocation=(), payment=()","Cache-Control":"no-store"})
    if settings.environment=="production": response.headers["Strict-Transport-Security"]="max-age=31536000; includeSubDomains"
    return response
for router in (auth.router,profile.router,ai.router,history.router,documents.router,intelligence.router,admin.router): app.include_router(router)
@app.get("/api/health")
def health(): return {"status":"ok","app":settings.app_name,"version":"2.0.0"}
frontend=Path(__file__).resolve().parent.parent/"frontend"
app.mount("/",StaticFiles(directory=frontend,html=True),name="frontend")
