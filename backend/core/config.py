from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    app_name: str = "VAANI AI"
    environment: str = "development"
    debug: bool = False
    docs_enabled: bool = True
    secret_key: str = Field(min_length=32)
    access_token_expire_minutes: int = Field(default=30, ge=5, le=120)
    database_url: str
    cors_origins: str = "http://127.0.0.1:8000,http://localhost:8000"
    allowed_hosts: str = "127.0.0.1,localhost"
    max_request_bytes: int = 1_048_576
    max_upload_bytes: int = 10_485_760
    rate_limit_per_minute: int = 30
    admin_emails: str = ""
    ai_provider: str = "openai-compatible"
    ai_api_key: str = ""
    ai_model: str = ""
    ai_base_url: str = "https://api.openai.com/v1"
    realtime_model: str = "gpt-realtime-2.1"
    realtime_voice_friendly: str = "marin"
    realtime_voice_energetic: str = "shimmer"
    realtime_voice_wise: str = "cedar"
    speech_model: str = "tts-1"
    speech_voice_friendly: str = "nova"
    speech_voice_energetic: str = "shimmer"
    speech_voice_wise: str = "alloy"
    ocr_languages: str = "eng+mar+hin+kan+tel"
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")
    @property
    def allowed_origins(self): return [x.strip() for x in self.cors_origins.split(",") if x.strip()]
    @property
    def hosts(self): return [x.strip() for x in self.allowed_hosts.split(",") if x.strip()]
    @property
    def admins(self): return [x.strip().lower() for x in self.admin_emails.split(",") if x.strip()]

@lru_cache
def get_settings() -> Settings: return Settings()
