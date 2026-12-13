from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.auth.models import User
from app.modules.auth.service import get_current_user
from app.modules.swipe.models import StatusEnum, UserMovie
from app.modules.users.schemas import UpdateProfileRequest

router = APIRouter()


@router.get("/users/{username}")
async def get_public_profile(username: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    total_q = await db.execute(
        select(func.count()).where(
            UserMovie.user_id == user.id,
            UserMovie.status == StatusEnum.watched,
        )
    )
    total_watched = total_q.scalar() or 0

    now_utc = datetime.now(timezone.utc)
    year_start = datetime(now_utc.year, 1, 1, tzinfo=timezone.utc)
    watch_ts = func.coalesce(UserMovie.updated_at, UserMovie.created_at)

    year_q = await db.execute(
        select(func.count()).where(
            UserMovie.user_id == user.id,
            UserMovie.status == StatusEnum.watched,
            watch_ts >= year_start,
        )
    )
    watched_this_year = year_q.scalar() or 0

    runtime_q = await db.execute(
        select(func.coalesce(func.sum(func.coalesce(UserMovie.runtime, 100)), 0)).where(
            UserMovie.user_id == user.id,
            UserMovie.status == StatusEnum.watched,
        )
    )
    total_runtime_mins = runtime_q.scalar() or 0

    return {
        "username": user.username,
        "bio": user.bio,
        "avatar_url": user.avatar_url,
        "joined": user.created_at.isoformat(),
        "total_watched": total_watched,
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

    since = datetime.now(timezone.utc) - timedelta(days=365)
    watch_ts = func.coalesce(UserMovie.updated_at, UserMovie.created_at)
    utc_day = func.date(func.timezone("UTC", watch_ts))

    activity_q = await db.execute(
        select(
            utc_day.label("day"),
            func.count().label("count"),
        )
        .where(
            UserMovie.user_id == user.id,
            UserMovie.status == StatusEnum.watched,
            watch_ts >= since,
        )
        .group_by(utc_day)
    )
    rows = activity_q.all()
    return [{"date": str(row.day), "count": row.count} for row in rows]


@router.get("/users/{username}/movies")
async def get_watched_movies(
    username: str,
    sort: Literal["recent", "rating"] = "recent",
    status: StatusEnum = StatusEnum.watched,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    watch_ts = func.coalesce(UserMovie.updated_at, UserMovie.created_at)
    q = select(UserMovie).where(
        UserMovie.user_id == user.id,
        UserMovie.status == status,
    )
    if sort == "rating":
        q = q.order_by(UserMovie.rating.desc().nullslast(), watch_ts.desc())
    else:
        q = q.order_by(watch_ts.desc())

    movies_q = await db.execute(q)
    movies = movies_q.scalars().all()

    return [
        {
            "movie_id": m.movie_id,
            "title": m.title,
            "poster_path": m.poster_path,
            "rating": float(m.rating) if m.rating is not None else None,
            "watched_at": (m.updated_at or m.created_at).isoformat(),
        }
        for m in movies
    ]


@router.put("/users/me")
async def update_profile(
    payload: UpdateProfileRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if "bio" in payload.model_fields_set:
        current_user.bio = payload.bio
    if "avatar_url" in payload.model_fields_set:
        current_user.avatar_url = payload.avatar_url
    await db.commit()
    return {"message": "Profile updated"}


@router.get("/users/{username}/follow-status")
async def get_follow_status(
    username: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.modules.social.models import Follow

    result = await db.execute(select(User).where(User.username == username))
    target = result.scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="User not found")

    follow_q = await db.execute(
        select(Follow).where(
            Follow.follower_id == current_user.id,
            Follow.following_id == target.id,
        )
    )
    is_following = follow_q.scalar_one_or_none() is not None
    return {"is_following": is_following, "target_user_id": target.id}
