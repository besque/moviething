from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.auth.service import get_current_user
from app.modules.swipe.models import UserMovie
from app.modules.swipe.schemas import MovieResponse, SwipeRequest
from app.modules.swipe.service import (
    get_recommendations,
    get_swipe_queue,
    record_swipe,
    remove_swipe,
)

router = APIRouter()


@router.post("/swipe", response_model=MovieResponse)
async def swipe(
    request: SwipeRequest,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await record_swipe(
        user_id=current_user.id,
        movie_id=request.movie_id,
        status=request.status,
        swipe_mode=request.swipe_mode,
        rating=request.rating,
        title=request.title,
        poster_path=request.poster_path,
        runtime=request.runtime,
        db=db,
    )


@router.get("/recommendation", response_model=list[int])
async def fetch_recommendations(
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await get_recommendations(db, current_user.id)


@router.get("/swipe/queue")
async def swipe_queue(
    genre_id: int | None = None,
    start_page: int = Query(default=1, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await get_swipe_queue(db, current_user.id, genre_id, start_page)


@router.get("/swipe/{movie_id}")
async def get_user_movie(
    movie_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    result = await db.execute(
        select(UserMovie).where(
            UserMovie.user_id == current_user.id,
            UserMovie.movie_id == movie_id,
        )
    )
    record = result.scalar_one_or_none()
    if not record:
        return None
    return {
        "status": record.status,
        "rating": float(record.rating) if record.rating is not None else None,
    }


@router.delete("/swipe/{movie_id}")
async def delete_user_movie(
    movie_id: int,
    db: AsyncSession = Depends(get_db),
    current_user=Depends(get_current_user),
):
    deleted = await remove_swipe(db, current_user.id, movie_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Swipe record not found")
    return {"deleted": True, "movie_id": movie_id}

