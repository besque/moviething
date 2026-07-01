from fastapi import APIRouter, Depends, HTTPException
from app.modules.social.service import follow, unfollow, load_feed
from app.modules.social.schemas import FollowRequest, FollowResponse, FeedItemResponse
from app.modules.social.models import Follow
from app.modules.auth.service import get_current_user
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db

router = APIRouter()

@router.post("/follow", response_model= FollowResponse)
async def follow_route(request : FollowRequest, db= Depends(get_db), current_user = Depends(get_current_user)):
    
    res = await follow(
        db=db,
        follower_id=current_user.id,
        following_id = request.following_id
    )
    
    return res

@router.post("/unfollow", response_model=dict)
async def unfollow_route(request : FollowRequest, db= Depends(get_db), current_user = Depends(get_current_user)):
    
    res = await unfollow(
        db=db,
        follower_id=current_user.id,
        following_id = request.following_id
    )
    
    return res

@router.get("/feed", response_model=list[FeedItemResponse])
async def feed_route( db=Depends(get_db),current_user=Depends(get_current_user)):
    
    res = await load_feed(
        db=db,
        user_id = current_user.id
    )
    
    return res