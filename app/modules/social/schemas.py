from pydantic import BaseModel
from app.modules.social.models import ActionEnum
from datetime import datetime

class FollowRequest(BaseModel):
    following_id : int

class FollowResponse(BaseModel):
    follower_id : int
    following_id : int
    created_at : datetime
    
class FeedItemResponse(BaseModel):
    id:                int
    user_id:           int
    actor_id:          int
    actor_username:    str
    actor_avatar:      str | None
    action_type:       ActionEnum
    movie_id:          int
    movie_title:       str | None
    movie_poster_path: str | None
    rating:            float | None
    created_at:        datetime

    class Config:
        from_attributes = True
    