from sqlalchemy import DateTime, Enum, DECIMAL, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime, timezone
from app.core.database import Base
import enum


class StatusEnum(str, enum.Enum):
    watched = "watched"
    want_to_watch = "want_to_watch"
    skipped = "skipped"
    
class SwipeModeEnum(str, enum.Enum):
    watched = "watched"
    discovery = "discovery"

class UserMovie(Base):
    __tablename__= "user_movie"
    __table_args__ = (
        UniqueConstraint("user_id", "movie_id", name="uq_user_movie"),
        Index("ix_user_movie_movie_id", "movie_id"),
        Index("ix_user_movie_user_status_created", "user_id", "status", "created_at"),
    )

    
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    movie_id: Mapped[int] = mapped_column()
    status : Mapped[StatusEnum] = mapped_column()
    swipe_mode : Mapped[SwipeModeEnum] = mapped_column()
    rating : Mapped[float | None] = mapped_column(DECIMAL(2,1) ,nullable=True)
    title : Mapped[str | None] = mapped_column(nullable=True)
    poster_path : Mapped[str | None] = mapped_column(nullable=True)
    runtime : Mapped[int | None] = mapped_column(nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default= lambda : datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
