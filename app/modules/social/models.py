from sqlalchemy import DateTime,  ForeignKey, Enum
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime, timezone
from app.core.database import Base
import enum

class Follow(Base):
    __tablename__="follows"
    
    id: Mapped[int] = mapped_column(primary_key=True)
    follower_id : Mapped[int] = mapped_column(ForeignKey("users.id"))
    following_id : Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default= lambda : datetime.now(timezone.utc))

class ActionEnum(str,enum.Enum):
    watched = "watched"
    rated = "rated"
    want_to_watch = "want_to_watch"
    
class FeedItem(Base):
    __tablename__="feed_items"
    
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id : Mapped[int] = mapped_column(ForeignKey("users.id"))
    actor_id : Mapped[int] = mapped_column(ForeignKey("users.id"))
    action_type : Mapped[ActionEnum] = mapped_column()
    movie_id : Mapped[int] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default= lambda : datetime.now(timezone.utc))
    

class TasteSimilarity(Base):
    __tablename__="taste_similarity"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id_a : Mapped[int] = mapped_column(ForeignKey("users.id"))
    user_id_b : Mapped[int] = mapped_column(ForeignKey("users.id"))
    score : Mapped[float] = mapped_column()
    computed_at : Mapped[datetime] = mapped_column(DateTime(timezone=True), default= lambda : datetime.now(timezone.utc))
    
    