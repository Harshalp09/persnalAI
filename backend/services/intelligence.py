"""Local, privacy-friendly text classification and lightweight language hints.

This module never sends text to a third party. It is a heuristic helper, not a
reliable language detector; AI translation remains responsible for context.
"""
import re

SENSITIVE_PATTERNS = [
    re.compile(r"\b\d{4,8}\b"),
    re.compile(r"(?i)\b(password|passcode|otp|one[- ]time code|cvv|pin)\b"),
    re.compile(r"(?i)\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b"),
]
URL_RE = re.compile(r"https?://|www\.", re.I)
PHONE_RE = re.compile(r"(?<!\w)(?:\+?\d[\d ()-]{7,}\d)(?!\w)")

def classify_text(text: str) -> dict:
    value = text.strip()
    if not value:
        return {"type": "empty", "label": "Empty text", "suggestions": [], "sensitive_warning": False}
    sensitive = any(pattern.search(value) for pattern in SENSITIVE_PATTERNS)
    if URL_RE.search(value): kind = "url"
    elif PHONE_RE.search(value) and len(value) < 80: kind = "contact_or_number"
    elif "\n" in value and len(value) > 180: kind = "document_or_paragraph"
    elif len(value.split()) <= 3: kind = "word_or_short_phrase"
    elif len(value) < 240 and (value.count("?") or re.search(r"(?i)^(hi|hello|dear|hey)\b", value)): kind = "message"
    elif len(value) > 700: kind = "long_document_text"
    else: kind = "paragraph"
    suggestions = {
        "url": ["read", "explain"], "contact_or_number": [],
        "word_or_short_phrase": ["explain", "translate", "vocabulary"],
        "message": ["explain", "translate", "reply", "scam_check"],
        "document_or_paragraph": ["explain", "translate", "summarize"],
        "long_document_text": ["summarize", "explain", "translate"],
        "paragraph": ["explain", "translate", "summarize"],
    }.get(kind, [])
    return {"type": kind, "label": kind.replace("_", " ").title(), "suggestions": suggestions,
            "sensitive_warning": sensitive,
            "notice": "This text may contain sensitive information. Review it and remove passwords, OTPs, PINs, and private identifiers before submitting." if sensitive else None}

def detect_language_hint(text: str) -> dict:
    value = text or ""
    counts = {
        "kn": len(re.findall(r"[\u0c80-\u0cff]", value)),
        "te": len(re.findall(r"[\u0c00-\u0c7f]", value)),
        "dev": len(re.findall(r"[\u0900-\u097f]", value)),
        "latin": len(re.findall(r"[A-Za-z]", value)),
    }
    if counts["kn"]: code="kn"
    elif counts["te"]: code="te"
    elif counts["dev"]:
        # Hindi/Marathi share Devanagari; lexical hints are weak and must be confirmed.
        marathi = len(re.findall(r"\b(आहे|आणि|मला|माझा|तुम्ही|करा|काय)\b", value))
        code = "mr" if marathi else "hi"
    elif counts["latin"]: code="en"
    else: code="unknown"
    return {"language": code, "confidence": "low" if code in {"mr","hi"} else ("medium" if code!="unknown" else "none"),
            "note": "Language detection is a hint. Confirm the language before translating, especially for Hindi and Marathi." if code in {"mr","hi"} else None}
