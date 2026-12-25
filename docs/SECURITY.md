# Security and Privacy Notes

## Implemented controls
- Argon2 password hashing; JWT access token expiry.
- Pydantic request validation and bounded text/file sizes.
- Authenticated user-owned history and preferences.
- CORS allowlist, production trusted-host allowlist, CSP, frame denial, MIME sniffing protection, referrer policy, and restrictive permissions policy.
- API rate limiting (in-process; suitable for local/single-process development only).
- Explicit user-triggered clipboard and microphone access.
- Opt-in history; in-memory document extraction; account deletion endpoint.
- AI provider secrets remain server-side.

## Required before public production
- Configure HTTPS and HSTS behind a correctly configured reverse proxy.
- Replace in-process limits with Redis/API-gateway limits and add per-user quotas.
- Implement refresh token rotation/revocation, email verification, password reset, MFA, and abuse detection.
- Use Alembic migrations; database TLS; least-privilege credentials; encrypted backups.
- Add malware scanning and sandboxing before accepting untrusted files at scale.
- Add CSRF protections if authentication moves to cookies. Current bearer-token design is stored in sessionStorage, so mitigate XSS rigorously and consider HttpOnly secure cookies with CSRF protection for production.
- Review provider data processing, data residency, retention, training, and contractual terms.
- Conduct threat modelling, dependency scanning, SAST/DAST, penetration testing, and privacy/legal review.

## Data principles
- Never log credentials, tokens, raw user text, or document contents.
- Never silently monitor the clipboard or microphone.
- Make provider transmission clear before users submit content.
- Keep retention short and user-controlled; support deletion workflows.
- Treat AI output as fallible. Do not represent scam checks or high-stakes translations as guarantees.


## Additional account and voice controls
- Password changes verify the current password, hash the new password with Argon2, and set `password_changed_at`; previously issued JWTs are rejected after this timestamp.
- Account export is authenticated and limited to the most recent 500 saved interactions.
- Account deletion requires password confirmation and cascades preferences/history.
- Admin analytics are allowlisted through `ADMIN_EMAILS`; the dashboard exposes aggregate usage and basic account metadata, not user message content.
- Realtime voice uses a short-lived provider client secret minted by the backend. The permanent AI key remains server-side. The browser requests microphone access only after the user presses Start, and Stop closes the peer connection and microphone tracks.
- If upgrading an existing database, apply `database/migrations/001_password_changed_at.sql` once.

Realtime providers receive live audio and may process it under their own terms. Configure only after reviewing provider retention, data use, and applicable regional requirements. The application cannot guarantee provider-side deletion.
