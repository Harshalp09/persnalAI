from sqlalchemy import BigInteger, Boolean, ForeignKey, String, Text, DECIMAL, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.db.session import Base

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[object] = mapped_column(DateTime, server_default=func.now())
    password_changed_at: Mapped[object | None] = mapped_column(DateTime, nullable=True)
    preferences = relationship("UserPreference", back_populates="user", cascade="all, delete-orphan", uselist=False)

class UserPreference(Base):
    __tablename__ = "user_preferences"
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    preferred_language: Mapped[str] = mapped_column(String(10), default="en")
    voice_agent: Mapped[str] = mapped_column(String(30), default="friendly")
    speech_speed: Mapped[float] = mapped_column(DECIMAL(3,2), default=1.0)
    communication_style: Mapped[str] = mapped_column(String(20), default="simple")
    user = relationship("User", back_populates="preferences")

class InteractionHistory(Base):
    __tablename__ = "interaction_history"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    operation: Mapped[str] = mapped_column(String(30))
    source_language: Mapped[str | None] = mapped_column(String(10), nullable=True)
    target_language: Mapped[str | None] = mapped_column(String(10), nullable=True)
    input_text: Mapped[str] = mapped_column(Text)
    output_text: Mapped[str] = mapped_column(Text)
    created_at: Mapped[object] = mapped_column(DateTime, server_default=func.now())
