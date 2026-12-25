# VAANI AI Architecture

## Request flow

1. Browser UI (HTML/CSS/Vanilla JS) collects user-initiated text, voice transcript, or file.
2. The frontend sends an authenticated request to FastAPI using a short-lived JWT.
3. FastAPI validates schemas, size limits, ownership, and operation.
4. AIProvider calls the configured OpenAI-compatible chat/speech API or returns explicitly labelled offline behavior.
5. SQLAlchemy persists only user preferences and interactions the user explicitly saves.
6. The browser renders text or plays audio. Clipboard and microphone are never activated in the background.

## Modules

- `backend/api/routes`: authentication, preferences, AI, history, document extraction.
- `backend/core`: environment configuration and password/JWT security.
- `backend/db`: SQLAlchemy engine/session.
- `backend/models`: user, preferences, and saved interactions.
- `backend/services/ai_provider.py`: provider boundary, persona prompts, offline fallback, neural speech.
- `backend/services/document_reader.py`: PDF text extraction and OCR.
- `frontend/assets/js`: API transport, dashboard interactions, browser voice interface.

## Data flow and retention

- Raw pasted text is held in browser memory until submitted.
- API requests are not automatically persisted.
- `save_history=true` explicitly stores the request and response for the signed-in owner.
- Documents are read into memory, extracted, and discarded; extracted text is returned to the user and is not automatically saved.
- Voice transcript history is kept in browser memory only in this release.

## Voice architecture

Browser SpeechRecognition (where supported) -> text turn -> `/api/ai/chat` -> AI provider -> `/api/ai/speech` -> audio playback. If neural speech is not configured, browser SpeechSynthesis is used. The current implementation is turn-based, not full-duplex streaming; the stop control cancels current playback.

## Production evolution

Use Alembic migrations; Redis-backed rate limits; refresh-token rotation and revocation; email verification/recovery and MFA; object storage with malware scanning if uploads are ever persisted; async job queue for long documents; WebRTC/streaming provider for low-latency voice; structured audit events without user text; OpenTelemetry and alerting.
