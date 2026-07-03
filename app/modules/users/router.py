from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, extract
from app.core.database import get_db
from app.modules.auth.models import User
from app.modules.swipe.models import UserMovie
from app.modules.auth.service import get_current_user
from datetime import datetime, timedelta, date

router = APIRouter()


@router.get("/users/{username}")
async def get_public_profile(username: str, db: AsyncSession = Depends(get_db)):
    # Fetch user
    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Total watched
    total_q = await db.execute(
        select(func.count()).where(
            UserMovie.user_id == user.id,
            UserMovie.status  == "watched"
        )
    )
    total_watched = total_q.scalar()

    # Watched this year
    year_start = datetime(datetime.now().year, 1, 1)
    year_q = await db.execute(
        select(func.count()).where(
            UserMovie.user_id    == user.id,
            UserMovie.status     == "watched",
            UserMovie.created_at >= year_start
        )
    )
    watched_this_year = year_q.scalar()

    # Total runtime (sum of runtimes, fallback 100min avg if null)
    runtime_q = await db.execute(
        select(func.sum(UserMovie.runtime)).where(
            UserMovie.user_id == user.id,
            UserMovie.status  == "watched"
        )
    )
    total_runtime_mins = runtime_q.scalar() or (total_watched * 100)

    return {
        "username":          user.username,
        "bio":               user.bio,
        "avatar_url":        user.avatar_url,
        "joined":            user.created_at.isoformat(),
        "total_watched":     total_watched,
        "watched_this_year": watched_this_year,
        "total_runtime_mins": total_runtime_mins,
    }


@router.get("/users/{username}/activity")
async def get_activity(username: str, db: AsyncSession = Depends(get_db)):
    """Returns movie watch counts per day for the last 365 days."""
    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    since = datetime.now() - timedelta(days=365)
    activity_q = await db.execute(
        select(
            func.date(UserMovie.created_at).label("day"),
            func.count().label("count")
        ).where(
            UserMovie.user_id    == user.id,
            UserMovie.status     == "watched",
            UserMovie.created_at >= since
        ).group_by(func.date(UserMovie.created_at))
    )
    rows = activity_q.all()
    return [{"date": str(row.day), "count": row.count} for row in rows]


@router.get("/users/{username}/movies")
async def get_watched_movies(
    username: str,
    sort:   str = "recent",   # recent | rating
    status  : str = "watched",  
    db:     AsyncSession = Depends(get_db)
):
    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    q = select(UserMovie).where(
        UserMovie.user_id == user.id,
        UserMovie.status  == status
    )
    if sort == "rating":
        q = q.order_by(UserMovie.rating.desc().nullslast())
    else:
        q = q.order_by(UserMovie.created_at.desc())

    movies_q = await db.execute(q)
    movies = movies_q.scalars().all()

    return [
        {
            "movie_id":    m.movie_id,
            "title":       m.title,
            "poster_path": m.poster_path,
            "rating":      m.rating,
            "watched_at":  m.created_at.isoformat(),
        }
        for m in movies
    ]


@router.put("/users/me")
async def update_profile(
    bio:        str | None = None,
    avatar_url: str | None = None,
    db:         AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if bio is not None:
        current_user.bio = bio
    if avatar_url is not None:
        current_user.avatar_url = avatar_url
    await db.commit()
    return {"message": "Profile updated"}


@router.get("/users/{username}/follow-status")
async def get_follow_status(
    username: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from app.modules.social.models import Follow
    result = await db.execute(select(User).where(User.username == username))
    target = result.scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    follow_q = await db.execute(
        select(Follow).where(
            Follow.follower_id  == current_user.id,
            Follow.following_id == target.id
        )
    )
    is_following = follow_q.scalar_one_or_none() is not None
    return { "is_following": is_following, "target_user_id": target.id }