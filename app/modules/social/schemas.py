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
    id : int
    user_id : int
    actor_id : int
    action_type : ActionEnum
    movie_id : int
    created_at : datetime
    