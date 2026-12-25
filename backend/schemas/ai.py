from pydantic import BaseModel, Field
from typing import Literal
Language = Literal["en", "mr", "hi", "kn", "te"]
Personality = Literal["friendly", "energetic", "wise"]
Operation = Literal["explain", "translate", "summarize", "reply", "vocabulary", "scam_check", "grammar", "pronunciation", "study_notes", "form_help"]
class TextRequest(BaseModel):
    text: str = Field(min_length=1, max_length=12000)
    target_language: Language = "en"
    operation: Operation = "explain"
    personality: Personality = "friendly"
    save_history: bool = False
class TextResponse(BaseModel):
    result: str
    provider: str
    demo: bool
    notice: str | None = None
class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=5000)
    language: Language = "en"
    personality: Personality = "friendly"
    history: list[dict] = Field(default_factory=list, max_length=8)
