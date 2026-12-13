from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.auth.service import get_current_user
from app.modules.social.repository import user_exists
from app.modules.social.schemas import FeedItemResponse, FollowRequest, FollowResponse
from app.modules.social.service import follow, load_feed, unfollow

router = APIRouter()


@router.post("/follow", response_model=FollowResponse)
async def follow_route(
    request: FollowRequest,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    if request.following_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot follow yourself")

    if not await user_exists(db, request.following_id):
        raise HTTPException(status_code=404, detail="User not found")

    return await follow(
        db=db,
        follower_id=current_user.id,
        following_id=request.following_id,
    )


@router.post("/unfollow", response_model=dict)
async def unfollow_route(
    request: FollowRequest,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await unfollow(
        db=db,
        follower_id=current_user.id,
        following_id=request.following_id,
    )


@router.get("/feed", response_model=list[FeedItemResponse])
async def feed_route(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await load_feed(
        db=db,
        user_id=current_user.id,
        limit=limit,
        offset=offset,
    )
