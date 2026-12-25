"""OpenAI-compatible provider adapter with an explicit offline fallback."""
import httpx
from backend.core.config import get_settings

LANGUAGES = {"en":"English", "mr":"Marathi", "hi":"Hindi", "kn":"Kannada", "te":"Telugu"}
PERSONAS = {
    "friendly": "You are Friendly Companion: warm, patient, reassuring, and simple.",
    "energetic": "You are Energetic Buddy: upbeat, curious, motivating, and conversational.",
    "wise": "You are Wise Companion: calm, thoughtful, respectful, and clear.",
}

class AIProvider:
    def __init__(self): self.settings = get_settings()

    def _chat(self, messages: list[dict], temperature: float = 0.4) -> str:
        s = self.settings
        if not s.ai_api_key or not s.ai_model or not s.ai_base_url:
            raise RuntimeError("AI provider is not configured. Add AI_API_KEY, AI_MODEL, and AI_BASE_URL to .env.")
        url = s.ai_base_url.rstrip("/") + "/chat/completions"
        response = httpx.post(url, headers={"Authorization": f"Bearer {s.ai_api_key}", "Content-Type":"application/json"}, json={"model":s.ai_model,"messages":messages,"temperature":temperature}, timeout=60)
        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"].strip()

    def process(self, text: str, operation: str, target_language: str, personality: str = "friendly") -> tuple[str, bool, str | None]:
        if not (self.settings.ai_api_key and self.settings.ai_model and self.settings.ai_base_url):
            return self._offline(text, operation, target_language), True, "Offline mode: configure AI_API_KEY, AI_MODEL, and AI_BASE_URL to enable full AI understanding."
        target = LANGUAGES[target_language]
        prompts = {
            "translate": f"Translate the supplied content into {target}. Preserve meaning, tone, names, dates, numbers, and formatting. Do not add facts. Return only the translation.",
            "summarize": f"Summarize the supplied content in {target}. Preserve important facts, dates, numbers, decisions, and action items. Clearly say if something is not specified.",
            "explain": f"Explain the supplied content in clear, accessible {target}. Explain difficult terms and practical meaning. Separate what the text explicitly says from any interpretation. Never invent facts.",
            "reply": f"Help draft a polite, context-appropriate reply in {target}. Do not assume facts not supplied. Give one concise suggested reply.",
            "vocabulary": f"In {target}, explain the key vocabulary in the supplied text with meanings and short examples.",
            "scam_check": f"Assess this message for possible scam indicators in {target}. Identify specific warning signs and safer verification steps. Never claim certainty or guarantee safety.",
            "grammar": f"Correct grammar and improve clarity in {target}. Preserve the writer's meaning and tone. Show the corrected text first, then briefly explain important changes.",
            "pronunciation": f"Help the user pronounce important words from this text. Respond in {target}; include simple syllable guidance and a short practice exercise. Do not invent IPA if uncertain.",
            "study_notes": f"Turn this content into structured study notes in {target}, with headings, key points, definitions, and five review questions. Do not add unsupported facts.",
            "form_help": f"Explain this form or notice in simple {target}. Explain each visible field, identify what information is requested, and clearly state when something is not present in the supplied text. Do not invent legal or official requirements.",
        }
        result = self._chat([{"role":"system","content":prompts[operation]}, {"role":"user","content":text}])
        return result, False, None

    def chat(self, text: str, language: str, personality: str, history: list[dict] | None = None) -> str:
        system = PERSONAS.get(personality, PERSONAS["friendly"]) + f" Respond in {LANGUAGES[language]}. Be concise but useful. Ask one clarifying question only when needed. Be transparent that you are an AI."
        messages = [{"role":"system","content":system}]
        for item in (history or [])[-8:]:
            if item.get("role") in {"user", "assistant"} and isinstance(item.get("content"), str): messages.append(item)
        messages.append({"role":"user","content":text})
        return self._chat(messages, 0.6)

    def speech(self, text: str, personality: str = "friendly") -> bytes:
        s=self.settings
        if not s.ai_api_key: raise RuntimeError("Neural speech is not configured. Add AI_API_KEY to .env.")
        voice={"friendly":s.speech_voice_friendly,"energetic":s.speech_voice_energetic,"wise":s.speech_voice_wise}.get(personality,s.speech_voice_friendly)
        response=httpx.post(s.ai_base_url.rstrip("/")+"/audio/speech",headers={"Authorization":f"Bearer {s.ai_api_key}"},json={"model":s.speech_model,"voice":voice,"input":text[:4000],"response_format":"mp3"},timeout=90)
        response.raise_for_status()
        return response.content

    @staticmethod
    def _offline(text: str, operation: str, target: str) -> str:
        # Useful deterministic functionality without pretending to be a language model.
        if operation == "summarize":
            sentences = [s.strip() for s in text.replace("\n", " ").split(".") if s.strip()]
            return "Offline extractive summary (not AI-generated):\n" + ". ".join(sentences[:3]) + ("." if sentences else "")
        if operation == "vocabulary":
            words = list(dict.fromkeys(w.strip(".,!?;:()[]{}\"'“”") for w in text.split() if len(w.strip(".,!?;:()[]{}\"'“”")) > 6))[:12]
            return "Offline vocabulary extraction (definitions require an AI provider):\n" + ("\n".join(f"• {w}" for w in words) if words else "No longer words found.")
        if operation == "scam_check":
            flags = [x for x in ["urgent", "verify", "password", "otp", "click", "prize", "bank", "account", "payment"] if x in text.lower()]
            return "Offline heuristic check — not a guarantee.\n" + ("Potential warning terms: " + ", ".join(flags) if flags else "No common warning terms detected; this does not mean the message is safe.") + "\nVerify through the organisation's official website or phone number. Never share OTPs or passwords."
        if operation == "reply": return "Offline mode cannot safely compose a context-aware reply. Configure an AI provider to enable this feature."
        if operation in {"grammar", "pronunciation", "study_notes", "form_help"}:
            return f"{operation.replace('_', ' ').title()} requires a configured AI provider. Your original text has not been sent to an external service.\n\n{text}"
        if operation == "translate": return f"Translation to {LANGUAGES[target]} requires an AI/translation provider. Your original text has not been changed:\n\n{text}"
        return "Offline mode received your text. Full contextual explanation requires an AI provider.\n\n" + text
