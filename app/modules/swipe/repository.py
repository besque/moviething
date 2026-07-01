from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.swipe.models import UserMovie
from sqlalchemy import select

async def save_swipe(db : AsyncSession, user_id, movie_id, status, swipe_mode, rating, title, poster_path, runtime) -> UserMovie:
    
    res = await db.execute(
        select(UserMovie).where(
            UserMovie.user_id == user_id,
            UserMovie.movie_id == movie_id
        )
    )
    
    existing = res.scalar_one_or_none()
    
    if existing:
        existing.status = status
        existing.swipe_mode = swipe_mode
        existing.rating = rating
        existing.title = title
        existing.poster_path = poster_path
        existing.runtime = runtime
    else:
        existing = UserMovie(
            user_id = user_id,
            movie_id = movie_id,
            status = status,
            swipe_mode = swipe_mode,
            rating = rating,
            title = title,
            poster_path = poster_path,
            runtime = runtime
        )
    
        db.add(existing)
    await db.commit()
    await db.refresh(existing)
    
    return existing

async def get_swiped_movie_ids(db: AsyncSession, user_id) -> set[int]:
    res = await db.execute(
        select(UserMovie.movie_id).where(UserMovie.user_id == user_id)
    )
    return {row[0] for row in res.all()}