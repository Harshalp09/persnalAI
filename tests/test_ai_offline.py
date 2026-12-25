from backend.core.config import get_settings
from backend.services.ai_provider import AIProvider


def test_missing_model_uses_explicit_offline_mode(monkeypatch):
    monkeypatch.setenv("SECRET_KEY", "test-secret-key-that-is-long-enough-123456")
    monkeypatch.setenv("DATABASE_URL", "sqlite://")
    monkeypatch.setenv("AI_API_KEY", "configured-key")
    monkeypatch.setenv("AI_MODEL", "")
    monkeypatch.setenv("AI_BASE_URL", "https://api.openai.com/v1")
    get_settings.cache_clear()
    try:
        result, demo, notice = AIProvider().process(
            "Please translate this sentence.", "translate", "mr"
        )
        assert demo is True
        assert "requires an AI/translation provider" in result
        assert "AI_MODEL" in notice
    finally:
        get_settings.cache_clear()
