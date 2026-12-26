"""OpenAI-compatible provider adapter with an explicit offline fallback.

Optimized for VAANI AI:
- Reuses HTTP connections for lower request overhead.
- Keeps voice-chat replies short.
- Sends only the latest four history messages.
- Preserves the existing text operations and offline fallbacks.

Note: This does not stream audio. Streaming voice requires changes to the
FastAPI route and frontend voice.js as well.
"""

import httpx
from backend.core.config import get_settings


LANGUAGES = {
    "en": "English",
    "mr": "Marathi",
    "hi": "Hindi",
    "kn": "Kannada",
    "te": "Telugu",
}

PERSONAS = {
    "friendly": "You are Friendly Companion: warm, patient, reassuring, and simple.",
    "energetic": "You are Energetic Buddy: upbeat, curious, motivating, and conversational.",
    "wise": "You are Wise Companion: calm, thoughtful, respectful, and clear.",
}

# A shared client reuses TCP connections between requests.
_HTTP_CLIENT = httpx.Client(
    timeout=httpx.Timeout(25.0, connect=5.0),
    limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
)


class AIProvider:
    def __init__(self):
        self.settings = get_settings()

    def _chat(
        self,
        messages: list[dict],
        temperature: float = 0.4,
        max_tokens: int = 500,
        timeout: float = 25.0,
    ) -> str:
        settings = self.settings

        if not (
            settings.ai_api_key
            and settings.ai_model
            and settings.ai_base_url
        ):
            raise RuntimeError(
                "AI provider is not configured. Add AI_API_KEY, AI_MODEL, "
                "and AI_BASE_URL to .env."
            )

        url = settings.ai_base_url.rstrip("/") + "/chat/completions"

        response = _HTTP_CLIENT.post(
            url,
            headers={
                "Authorization": f"Bearer {settings.ai_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": settings.ai_model,
                "messages": messages,
                "temperature": temperature,
                "max_tokens": max_tokens,
            },
            timeout=httpx.Timeout(timeout, connect=5.0),
        )
        response.raise_for_status()

        data = response.json()
        content = data["choices"][0]["message"].get("content")

        if not isinstance(content, str) or not content.strip():
            raise RuntimeError("The AI provider returned an empty response.")

        return content.strip()

    def process(
        self,
        text: str,
        operation: str,
        target_language: str,
        personality: str = "friendly",
    ) -> tuple[str, bool, str | None]:
        settings = self.settings

        if not (
            settings.ai_api_key
            and settings.ai_model
            and settings.ai_base_url
        ):
            return (
                self._offline(text, operation, target_language),
                True,
                "Offline mode: configure AI_API_KEY, AI_MODEL, and "
                "AI_BASE_URL to enable full AI understanding.",
            )

        if target_language not in LANGUAGES:
            raise ValueError(f"Unsupported language: {target_language}")

        target = LANGUAGES[target_language]

        prompts = {
            "translate": (
                f"Translate the supplied content into {target}. Preserve "
                "meaning, tone, names, dates, numbers, and formatting. "
                "Do not add facts. Return only the translation."
            ),
            "summarize": (
                f"Summarize the supplied content in {target}. Preserve "
                "important facts, dates, numbers, decisions, and action items. "
                "Clearly say if something is not specified."
            ),
            "explain": (
                f"Explain the supplied content in clear, accessible {target}. "
                "Explain difficult terms and practical meaning. Separate what "
                "the text explicitly says from interpretation. Never invent facts."
            ),
            "reply": (
                f"Help draft a polite, context-appropriate reply in {target}. "
                "Do not assume facts not supplied. Give one concise suggested reply."
            ),
            "vocabulary": (
                f"In {target}, explain the key vocabulary in the supplied text "
                "with meanings and short examples."
            ),
            "scam_check": (
                f"Assess this message for possible scam indicators in {target}. "
                "Identify specific warning signs and safer verification steps. "
                "Never claim certainty or guarantee safety."
            ),
            "grammar": (
                f"Correct grammar and improve clarity in {target}. Preserve "
                "the writer's meaning and tone. Show the corrected text first, "
                "then briefly explain important changes."
            ),
            "pronunciation": (
                f"Help the user pronounce important words from this text. "
                f"Respond in {target}; include simple syllable guidance and "
                "a short practice exercise. Do not invent IPA if uncertain."
            ),
            "study_notes": (
                f"Turn this content into structured study notes in {target}, "
                "with headings, key points, definitions, and five review "
                "questions. Do not add unsupported facts."
            ),
            "form_help": (
                f"Explain this form or notice in simple {target}. Explain each "
                "visible field, identify what information is requested, and "
                "clearly state when something is not present in the supplied "
                "text. Do not invent legal or official requirements."
            ),
        }

        if operation not in prompts:
            raise ValueError(f"Unsupported AI operation: {operation}")

        result = self._chat(
            [
                {"role": "system", "content": prompts[operation]},
                {"role": "user", "content": text},
            ],
            temperature=0.3,
            max_tokens=1000,
            timeout=45.0,
        )

        return result, False, None

    def chat(
        self,
        text: str,
        language: str,
        personality: str,
        history: list[dict] | None = None,
    ) -> str:
        if language not in LANGUAGES:
            raise ValueError(f"Unsupported language: {language}")

        system = (
            PERSONAS.get(personality, PERSONAS["friendly"])
            + f" Respond in {LANGUAGES[language]}. "
            "Keep replies short, natural, and conversational. "
            "Usually use one to three sentences. "
            "Avoid unnecessary introductions and repetition. "
            "Be transparent that you are an AI."
        )

        messages = [{"role": "system", "content": system}]

        # A smaller history reduces request size and processing time.
        for item in (history or [])[-4:]:
            if (
                isinstance(item, dict)
                and item.get("role") in {"user", "assistant"}
                and isinstance(item.get("content"), str)
            ):
                messages.append(
                    {
                        "role": item["role"],
                        "content": item["content"],
                    }
                )

        messages.append({"role": "user", "content": text})

        return self._chat(
            messages,
            temperature=0.5,
            max_tokens=180,
            timeout=25.0,
        )

    def speech(self, text: str, personality: str = "friendly") -> bytes:
        settings = self.settings

        if not (
            settings.ai_api_key
            and settings.ai_base_url
            and settings.speech_model
        ):
            raise RuntimeError(
                "Neural speech is not configured. Check AI_API_KEY, "
                "AI_BASE_URL, and SPEECH_MODEL in .env."
            )

        voice = {
            "friendly": settings.speech_voice_friendly,
            "energetic": settings.speech_voice_energetic,
            "wise": settings.speech_voice_wise,
        }.get(personality, settings.speech_voice_friendly)

        response = _HTTP_CLIENT.post(
            settings.ai_base_url.rstrip("/") + "/audio/speech",
            headers={
                "Authorization": f"Bearer {settings.ai_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": settings.speech_model,
                "voice": voice,
                "input": text[:4000],
                "response_format": "mp3",
            },
            timeout=httpx.Timeout(90.0, connect=5.0),
        )
        response.raise_for_status()
        return response.content

    @staticmethod
    def _offline(text: str, operation: str, target: str) -> str:
        # Deterministic fallback; it does not pretend to be a language model.
        if operation == "summarize":
            sentences = [
                sentence.strip()
                for sentence in text.replace("\n", " ").split(".")
                if sentence.strip()
            ]
            summary = ". ".join(sentences[:3])
            if summary and not summary.endswith("."):
                summary += "."
            return (
                "Offline extractive summary (not AI-generated):\n" + summary
            )

        if operation == "vocabulary":
            words = list(
                dict.fromkeys(
                    word.strip(".,!?;:()[]{}\"'“”")
                    for word in text.split()
                    if len(word.strip(".,!?;:()[]{}\"'“”")) > 6
                )
            )[:12]

            return (
                "Offline vocabulary extraction (definitions require an AI provider):\n"
                + (
                    "\n".join(f"• {word}" for word in words)
                    if words
                    else "No longer words found."
                )
            )

        if operation == "scam_check":
            flags = [
                term
                for term in [
                    "urgent",
                    "verify",
                    "password",
                    "otp",
                    "click",
                    "prize",
                    "bank",
                    "account",
                    "payment",
                ]
                if term in text.lower()
            ]

            result = (
                "Potential warning terms: " + ", ".join(flags)
                if flags
                else "No common warning terms detected; this does not mean "
                "the message is safe."
            )

            return (
                "Offline heuristic check — not a guarantee.\n"
                + result
                + "\nVerify through the organisation's official website or "
                "phone number. Never share OTPs or passwords."
            )

        if operation == "reply":
            return (
                "Offline mode cannot safely compose a context-aware reply. "
                "Configure an AI provider to enable this feature."
            )

        if operation in {
            "grammar",
            "pronunciation",
            "study_notes",
            "form_help",
        }:
            return (
                f"{operation.replace('_', ' ').title()} requires a configured "
                "AI provider. Your original text has not been sent to an "
                "external service.\n\n"
                + text
            )

        if operation == "translate":
            language_name = LANGUAGES.get(target, target)
            return (
                f"Translation to {language_name} requires an AI/translation "
                "provider. Your original text has not been changed:\n\n"
                + text
            )

        return (
            "Offline mode received your text. Full contextual explanation "
            "requires an AI provider.\n\n"
            + text
        )
