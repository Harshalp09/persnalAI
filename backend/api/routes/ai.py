from fastapi import APIRouter, Depends, HTTPException, Request
from backend.core.limiter import limiter
from fastapi.responses import Response
from sqlalchemy.orm import Session
from backend.api.deps import get_current_user
from backend.db.session import get_db
from backend.models.user import User, InteractionHistory
from backend.schemas.ai import TextRequest, TextResponse, ChatRequest
from backend.services.ai_provider import AIProvider
router = APIRouter(prefix="/api/ai", tags=["AI intelligence"])
@router.post("/text", response_model=TextResponse)
@limiter.limit("20/minute")
def process_text(request: Request, payload: TextRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    try: result, demo, notice = AIProvider().process(payload.text, payload.operation, payload.target_language, payload.personality)
    except Exception: raise HTTPException(status_code=502, detail="AI provider request failed. Check provider settings and try again.")
    if payload.save_history:
        db.add(InteractionHistory(user_id=user.id, operation=payload.operation, target_language=payload.target_language, input_text=payload.text, output_text=result)); db.commit()
    return TextResponse(result=result, provider="offline" if demo else "configured", demo=demo, notice=notice)
@router.post("/chat")
@limiter.limit("20/minute")
def chat(request: Request, payload: ChatRequest, user: User = Depends(get_current_user)):
    try: return {"reply": AIProvider().chat(payload.message, payload.language, payload.personality, payload.history), "provider":"configured"}
    except Exception: raise HTTPException(status_code=503, detail="Conversational AI is unavailable. Check provider settings and try again.")
@router.get("/capabilities")
def capabilities():
    from backend.core.config import get_settings
    s=get_settings(); configured=bool(s.ai_api_key and s.ai_model and s.ai_base_url)
    return {"text_ai":configured,"chat":configured,"browser_speech":True,"document_extraction":True,"supported_languages":["en","mr","hi","kn","te"],"mode":"connected" if configured else "offline"}

@router.post("/speech")
@limiter.limit("10/minute")
def speech(request: Request, payload: dict, user: User = Depends(get_current_user)):
    text=payload.get("text", "")
    personality=payload.get("personality", "friendly")
    if not isinstance(text,str) or not text.strip() or len(text)>4000: raise HTTPException(422,"Text must contain 1 to 4,000 characters")
    if personality not in {"friendly","energetic","wise"}: raise HTTPException(422,"Unknown voice personality")
    try: audio=AIProvider().speech(text,personality)
    except Exception: raise HTTPException(503,"Neural speech is unavailable. Check your speech provider configuration.")
    return Response(content=audio,media_type="audio/mpeg",headers={"Cache-Control":"no-store"})


@router.post("/realtime-session")
@limiter.limit("5/minute")
def create_realtime_session(request: Request, payload: dict, http_response: Response, user: User = Depends(get_current_user)):
    """Mint a short-lived Realtime token; the permanent API key never reaches the browser."""
    import hashlib
    import httpx
    from urllib.parse import urlparse
    from backend.core.config import get_settings
    s = get_settings()
    parsed_base = urlparse(s.ai_base_url)
    if not s.ai_api_key or parsed_base.scheme != "https" or parsed_base.hostname != "api.openai.com":
        raise HTTPException(status_code=503, detail="OpenAI Realtime is not configured. Set AI_API_KEY and use the OpenAI API base URL.")
    language = payload.get("language", "en")
    personality = payload.get("personality", "friendly")
    languages = {"en":"English", "mr":"Marathi", "hi":"Hindi", "kn":"Kannada", "te":"Telugu"}
    personas = {
        "friendly": "You are VAANI's Friendly Companion: warm, patient, reassuring, simple, and respectful.",
        "energetic": "You are VAANI's Energetic Buddy: upbeat, curious, motivating, positive, and conversational.",
        "wise": "You are VAANI's Wise Companion: calm, thoughtful, mature, respectful, and clear."
    }
    if language not in languages or personality not in personas:
        raise HTTPException(status_code=422, detail="Unsupported language or voice personality")
    voices = {"friendly":s.realtime_voice_friendly, "energetic":s.realtime_voice_energetic, "wise":s.realtime_voice_wise}
    instructions = personas[personality] + f" Speak naturally and concisely. Prefer {languages[language]}, but understand the user's language. Let the user interrupt you. You are an AI companion; never claim to be human. Do not invent facts."
    safety_id = hashlib.sha256((s.secret_key + ":" + str(user.id)).encode()).hexdigest()[:64]
    body = {
        "expires_after": {"anchor":"created_at", "seconds":600},
        "session": {
            "type":"realtime",
            "model":s.realtime_model,
            "instructions":instructions,
            "audio":{
                "input":{"transcription":{"model":"gpt-transcribe"},"turn_detection":{"type":"server_vad","create_response":True,"interrupt_response":True}},
                "output":{"voice":voices[personality]}
            }
        }
    }
    try:
        response = httpx.post(
            "https://api.openai.com/v1/realtime/client_secrets",
            headers={"Authorization":f"Bearer {s.ai_api_key}","Content-Type":"application/json","OpenAI-Safety-Identifier":safety_id},
            json=body, timeout=20
        )
        response.raise_for_status()
        data = response.json()
        value = data.get("value")
        expires_at = data.get("expires_at")
        if not isinstance(value, str) or not value.strip() or not isinstance(expires_at, int):
            raise ValueError("Realtime API returned an invalid client secret")
        http_response.headers["Cache-Control"] = "no-store"
        return {"value":value,"expires_at":expires_at,"model":s.realtime_model}
    except Exception:
        raise HTTPException(status_code=502, detail="Could not create a Realtime session. Check API project access and Realtime model availability.")
