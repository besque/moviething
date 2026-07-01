from fastapi import APIRouter, Depends, HTTPException
from app.modules.swipe.service import record_swipe, get_swipe_queue
from app.modules.swipe.schemas import SwipeRequest, MovieResponse
from app.modules.auth.service import get_current_user
from app.modules.swipe.models import UserMovie
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.config import settings
from sqlalchemy import select
import json
import redis

router = APIRouter()

@router.post("/swipe", response_model=MovieResponse)
async def swipe(request: SwipeRequest, db: AsyncSession = Depends(get_db), current_user = Depends(get_current_user)):
    res = await record_swipe(
        user_id     = current_user.id,
        movie_id    = request.movie_id,
        status      = request.status,
        swipe_mode  = request.swipe_mode,
        rating      = request.rating,
        title       = request.title,
        poster_path = request.poster_path,
        runtime     = request.runtime,
        db          = db
    )
    return res

@router.get("/recommendation", response_model = list[int])
async def fetch_recommendations(current_user=Depends(get_current_user)):
    
    r = redis.from_url(settings.REDIS_URL, decode_responses=True)
    res = r.get(f"recommendations:{current_user.id}")
    if res:
        return json.loads(res)
    else:
        raise HTTPException(status_code=404, detail="no recommendations yet")
    
@router.get("/swipe/queue")
async def swipe_queue(
    genre_id: int | None = None,
    start_page: int = 1,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user)
):
    return await get_swipe_queue(db, current_user.id, genre_id, start_page)
    
@router.get("/swipe/{movie_id}")
async def get_user_movie(movie_id: int, db: AsyncSession = Depends(get_db), current_user=Depends(get_current_user)):
    result = await db.execute(
        select(UserMovie).where(
            UserMovie.user_id == current_user.id,
            UserMovie.movie_id == movie_id
        )
    )
    record = result.scalar_one_or_none()
    if not record:
        return None
    return {"status": record.status, "rating": record.rating}
