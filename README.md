# VAANI AI — Multilingual Personal Companion

A privacy-conscious web application built with **HTML5, CSS3, Vanilla JavaScript, Python FastAPI, and MySQL**. The project combines text understanding, translation/summarization, document extraction, browser speech recognition, selectable companion personalities, optional neural speech, user preferences, and opt-in history.

> This repository is a complete application foundation with working local/offline paths and configurable AI-provider integration. A real AI model and neural voice require your own provider credentials. Browser speech recognition depends on browser and operating-system support. Never deploy with example secrets.

## Features

### Available in the application
- Responsive dashboard and navigation.
- Registration and login; Argon2 password hashing; short-lived JWT bearer tokens.
- User-owned preferences: language, voice personality, speaking speed, communication style.
- Supported language choices: English, Marathi, Hindi, Kannada, Telugu.
- Text operations: explain, translate, summarize, suggest a reply, extract vocabulary, heuristic scam-warning check, grammar improvement, pronunciation practice, study notes, and form/notice explanation.
- Explicit clipboard paste button; no background clipboard polling.
- Opt-in history saving and user-controlled history deletion.
- PDF text extraction and image OCR; scanned-PDF OCR when Tesseract is installed; files processed in memory, not persisted.
- Turn-based browser speech recognition and typed chat fallback.
- Optional neural speech through an OpenAI-compatible `/audio/speech` endpoint; browser speech synthesis fallback.
- Optional low-latency, interruptible WebRTC voice through OpenAI Realtime using short-lived client secrets minted by the FastAPI backend.
- Three selectable personas: Friendly Companion, Energetic Buddy, Wise Companion.
- Security headers, allowlisted CORS, host validation in production, request/upload limits, rate limiting, password change with old-token invalidation, account export, password-confirmed account deletion, and allowlisted aggregate admin analytics.
- Docker Compose, tests, and CI workflow.

### Provider-dependent capabilities
- High-quality multilingual translation, explanation, study notes, form help, and generated replies require a configured text model.
- Neural TTS requires a compatible speech endpoint.
- Live, interruptible WebRTC voice requires an OpenAI API key with Realtime model access and incurs provider usage charges. The standard API key remains server-side; the browser receives only a short-lived client secret.
- Browser speech recognition quality and supported language availability depend on the browser. Browser speech is the fallback when Realtime is not configured.

Without an AI API key, the app uses clearly labelled offline behavior. Offline translation does **not** claim to translate; the heuristic scam check is not a safety guarantee.

## Technology
- Frontend: HTML5, CSS3, Vanilla JavaScript (no React, no Node.js).
- Backend: Python 3.12+, FastAPI, SQLAlchemy 2.
- Database: MySQL 8+, PyMySQL.
- Authentication: JWT + Argon2.
- AI adapter: OpenAI-compatible Chat Completions and Speech endpoints.
- Documents: PyMuPDF, Pillow, pytesseract + system Tesseract OCR.

## Folder structure

```text
VAANI-AI/
├── frontend/
│   ├── index.html
│   └── assets/
│       ├── css/style.css
│       └── js/{api.js,app.js,voice.js,realtime.js,settings.js,admin.js}
├── backend/
│   ├── main.py
│   ├── api/
│   │   ├── deps.py
│   │   └── routes/{auth.py,profile.py,ai.py,history.py,documents.py,intelligence.py,admin.py}
│   ├── core/{config.py,security.py,limiter.py}
│   ├── db/session.py
│   ├── models/user.py
│   ├── schemas/{auth.py,ai.py}
│   └── services/{ai_provider.py,document_reader.py,intelligence.py}
├── database/schema.sql
├── database/migrations/
├── docs/{ARCHITECTURE.md,SECURITY.md}
├── tests/
├── .github/workflows/ci.yml
├── .env.example
├── Dockerfile
├── docker-compose.yml
└── requirements.txt
```

## Local setup — Windows PowerShell

1. Install Python 3.12+, MySQL Server 8+, MySQL Workbench, and (for image/scanned PDF OCR) Tesseract OCR with `eng`, `mar`, `hin`, `kan`, and `tel` trained data.
2. Extract the ZIP and open the `VAANI-AI` folder in VS Code.
3. Create and activate a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

4. Create `.env`:

```powershell
Copy-Item .env.example .env
```

5. Create the database in MySQL Workbench by running `database/schema.sql`. Create a dedicated DB user (do not use root for the app):

```sql
CREATE USER 'vaani_app'@'localhost' IDENTIFIED BY 'a-long-unique-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
ON vaani_ai_db.* TO 'vaani_app'@'localhost';
FLUSH PRIVILEGES;
```

6. Edit `.env`: set a unique database password and a cryptographically random `SECRET_KEY` (at least 32 random bytes). Set `DATABASE_URL` to your local MySQL connection.
7. Run the API and static frontend:

```powershell
uvicorn backend.main:app --reload
```

Open `http://127.0.0.1:8000`. During development, API docs are at `http://127.0.0.1:8000/docs`.

## Enable live Realtime voice

Set `AI_API_KEY` to a valid OpenAI API key and keep `AI_BASE_URL=https://api.openai.com/v1`. Confirm that your project has access to the configured Realtime model. Configure the model and three voice IDs with `REALTIME_MODEL`, `REALTIME_VOICE_FRIENDLY`, `REALTIME_VOICE_ENERGETIC`, and `REALTIME_VOICE_WISE`. The backend creates a short-lived client secret; the permanent key is never exposed to browser JavaScript. See the [OpenAI WebRTC guide](https://developers.openai.com/api/docs/guides/voice-webrtc) and [client-secret API reference](https://developers.openai.com/api/reference/resources/realtime/subresources/client_secrets/methods/create).

The browser requests microphone access only after the user presses Start. Live voice sends audio to OpenAI; review the provider's current data processing and retention terms before enabling it.

## Enable real AI and neural voice

The adapter supports an OpenAI-compatible API. Add these to `.env` using the provider's actual values:

```dotenv
AI_API_KEY=your-secret-provider-key
AI_MODEL=your-chat-model-name
AI_BASE_URL=https://api.openai.com/v1
SPEECH_MODEL=tts-1
SPEECH_VOICE_FRIENDLY=nova
SPEECH_VOICE_ENERGETIC=shimmer
SPEECH_VOICE_WISE=alloy
```

Use a provider/model that supports your target languages. Check its current API compatibility, voice availability, regional processing, retention, and training policy. Keep keys only in the backend `.env`/secret manager; never put them in frontend JavaScript or commit them. A configured API provider may receive the text the user explicitly submits. Obtain consent and review provider terms before production.

## Docker setup

1. Copy `.env.example` to `.env` and replace all example secrets/passwords.
2. Ensure `DATABASE_URL` is set in `.env` for the local run or allow Compose to override it for the container. The Compose file uses `DB_PASSWORD`, `DB_ROOT_PASSWORD`, and `SECRET_KEY`.
3. Start:

```bash
docker compose up --build
```

The container includes Tesseract and common Indian language data. OCR language packs increase image size. Open `http://localhost:8000`.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Sign in |
| GET | `/api/profile/me` | Current user |
| GET/PUT | `/api/profile/preferences` | Read/update preferences |
| DELETE | `/api/profile/account` | Delete account and related rows |
| POST | `/api/ai/text` | Explain/translate/summarize/reply/vocabulary/scam check |
| POST | `/api/ai/chat` | Companion conversation turn |
| POST | `/api/ai/speech` | Generate neural speech audio |
| GET | `/api/ai/capabilities` | Provider and feature status |
| GET/DELETE | `/api/history` | List/delete saved history |
| POST | `/api/documents/extract` | Extract PDF/image text in memory |

All user endpoints require `Authorization: Bearer <access_token>` except registration, login, and health. Do not expose the API directly to the public without HTTPS, a reverse proxy, production database migrations, monitoring, and a security review.

## Privacy and security behavior

- Clipboard access only occurs after the user presses the paste control. There is no background polling.
- Text history is saved only when the user checks the save-history option.
- Uploaded files are processed in memory and are not stored by this implementation.
- Text sent to a configured AI provider leaves your server. Provider privacy/retention must be reviewed.
- Do not paste passwords, OTPs, payment credentials, or secrets.
- Use HTTPS in production, a secrets manager, least-privilege DB credentials, backups, dependency scanning, malware scanning, and a shared rate limiter such as Redis.
- This is not a substitute for a formal penetration test, privacy impact assessment, or legal review.

## Verification

```bash
python -m compileall backend
python -m pytest -q
```

The test suite requires the packages in `requirements.txt`. Also test registration/login, account deletion, all language pairs with fluent speakers, PDF/OCR quality, browser microphone permissions, and provider failures in your target environment.

## Important implementation boundaries

This app is not a full-duplex real-time voice system yet. It performs browser speech recognition one turn at a time, sends recognized text to the configured chat model, then plays neural speech (if configured) or browser speech synthesis. True interruptible low-latency streaming with barge-in requires a provider's realtime/WebRTC or streaming speech API and a dedicated session/signalling implementation. Likewise, the local scam checker is a warning heuristic, not a classifier or guarantee. Do not use it as the sole basis for financial or security decisions.


## VAANI AI expanded capabilities

### Smart local inspection
The browser classifies pasted content (paragraph, message, URL, short phrase, long document) locally and warns about common secret indicators such as OTP/password/PIN terms. This is a heuristic, not a secret detector; users must still review content before submitting. Clipboard access is user-triggered only.

The authenticated `/api/intelligence/classify` and `/api/intelligence/detect-language` endpoints provide server-side local heuristics. Hindi and Marathi share Devanagari; their distinction is uncertain, so the detector explicitly reports low confidence.

### Additional AI workflows
The text engine supports explanation, translation, summarization, reply drafting, vocabulary, scam-warning review, grammar improvement, pronunciation practice, study notes, and form/notice explanation. Full contextual outputs require a configured OpenAI-compatible text model. Offline outputs are explicitly labeled and are not represented as full AI results.

### Realtime voice
When using an OpenAI API key and a Realtime-enabled project, VAANI can mint a short-lived client secret on the backend and establish a browser WebRTC audio session. The permanent API key is never sent to the browser. The user must press Start and grant microphone permission. The Realtime model handles live turn-taking and interruption; Stop closes the peer connection and microphone tracks. This is an optional provider integration and incurs provider usage charges. Confirm model and voice availability in your OpenAI project before deployment.

Configuration:
- `AI_API_KEY` — server-only OpenAI API key
- `AI_BASE_URL=https://api.openai.com/v1`
- `REALTIME_MODEL=gpt-realtime-2.1`
- `REALTIME_VOICE_FRIENDLY=marin`
- `REALTIME_VOICE_ENERGETIC=shimmer`
- `REALTIME_VOICE_WISE=cedar`

### Privacy self-service
- `GET /api/profile/export` exports account profile, preferences, and up to 500 recent saved interactions.
- `PUT /api/profile/password` changes password after current-password verification.
- `DELETE /api/profile/account` deletes the account and dependent records after password confirmation.
- History remains opt-in; documents are processed in memory and are not persisted.

### Important production checklist
This codebase is a deployable application foundation, not a substitute for a production security review. Before accepting real users: configure HTTPS; use a managed MySQL service with TLS and least-privilege DB credentials; use Redis-backed rate limits; add email verification, password reset and MFA; add Alembic migrations; review AI provider retention and data processing terms; configure backups and monitoring; perform dependency, penetration, privacy, and accessibility testing. Test Indian-language speech and OCR with native speakers and real devices. No scam detector or translation is guaranteed correct.


## Admin analytics
Set `ADMIN_EMAILS=admin@example.com` in `.env` (comma-separated for multiple administrators). Only those signed-in email addresses can access `/api/admin/overview`, `/api/admin/users`, and the Admin analytics screen. The dashboard deliberately excludes user message contents.

## Account privacy controls
The Settings & privacy screen provides data export, password change, and password-confirmed account deletion. Password changes invalidate tokens issued before the change. If upgrading an older database, apply `database/migrations/001_password_changed_at.sql` once.

## Validation status
The source was checked for Python compilation, JavaScript syntax, HTML parsing, ZIP integrity, and local text-intelligence behavior. Full pytest/API/database integration tests require installing `requirements.txt` and running against a configured MySQL instance; they were not executed in this build environment. Production deployment still requires the checklist in `docs/SECURITY.md`.
