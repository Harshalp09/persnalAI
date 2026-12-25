from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, Request
from backend.core.limiter import limiter
from backend.api.deps import get_current_user
from backend.models.user import User
from backend.core.config import get_settings
from backend.services.document_reader import extract_document
router = APIRouter(prefix="/api/documents", tags=["documents"])
ALLOWED = {"application/pdf", "image/png", "image/jpeg", "image/webp"}
def _matches_file_signature(data: bytes, content_type: str) -> bool:
    signatures = {
        "application/pdf": data.startswith(b"%PDF-"),
        "image/png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/jpeg": data.startswith(b"\xff\xd8\xff"),
        "image/webp": len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP",
    }
    return signatures.get(content_type, False)
@router.post("/extract")
@limiter.limit("8/minute")
async def extract(request: Request, file: UploadFile = File(...), user: User = Depends(get_current_user)):
    settings=get_settings()
    if file.content_type not in ALLOWED: raise HTTPException(415, "Only PDF, PNG, JPEG, and WebP files are accepted")
    data=await file.read(settings.max_upload_bytes+1)
    if not data or len(data)>settings.max_upload_bytes: raise HTTPException(413, "File is empty or exceeds the 10 MB limit")
    if not _matches_file_signature(data,file.content_type): raise HTTPException(415,"File content does not match its declared type")
    # File is processed in memory only; never persisted.
    try: text, method=extract_document(data,file.content_type)
    except RuntimeError as exc: raise HTTPException(503,str(exc))
    if not text.strip(): return {"filename":file.filename,"text":"","method":method,"notice":"No embedded text found. This may be a scanned PDF; OCR can be enabled with a local Tesseract installation."}
    return {"filename":file.filename,"text":text,"method":method,"notice":"Processed in memory. The uploaded file was not stored."}
@router.post("/validate")
@limiter.limit("8/minute")
async def validate(request: Request, file: UploadFile = File(...), user: User = Depends(get_current_user)):
    settings=get_settings()
    if file.content_type not in ALLOWED: raise HTTPException(415,"Unsupported file type")
    data=await file.read(settings.max_upload_bytes+1)
    if not data or len(data)>settings.max_upload_bytes: raise HTTPException(413,"File is empty or exceeds the upload limit")
    if not _matches_file_signature(data,file.content_type): raise HTTPException(415,"File content does not match its declared type")
    return {"filename":file.filename,"bytes":len(data),"validated":True,"stored":False}
