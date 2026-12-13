from datetime import datetime, timezone
import re

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.swipe.models import UserMovie

_TMDB_IMAGE_RE = re.compile(r"^https?://image\.tmdb\.org/t/p/[^/]+(/.+)$")


def normalize_poster_path(poster_path: str | None) -> str | None:
    if not poster_path:
        return None
    stripped = poster_path.strip()
    if not stripped:
        return None
    match = _TMDB_IMAGE_RE.match(stripped)
    if match:
        return match.group(1)
    return stripped


async def save_swipe(
    db: AsyncSession,
    user_id: int,
    movie_id: int,
    status,
    swipe_mode,
    rating: float | None,
    title: str | None,
    poster_path: str | None,
    runtime: int | None,
) -> UserMovie:
    now = datetime.now(timezone.utc)
    normalized_poster = normalize_poster_path(poster_path)

    stmt = pg_insert(UserMovie).values(
        user_id=user_id,
        movie_id=movie_id,
        status=status,
        swipe_mode=swipe_mode,
        rating=rating,
        title=title,
        poster_path=normalized_poster,
        runtime=runtime,
        created_at=now,
        updated_at=now,
    )
    stmt = stmt.on_conflict_do_update(
        index_elements=["user_id", "movie_id"],
        set_={
            "status": stmt.excluded.status,
            "swipe_mode": stmt.excluded.swipe_mode,
            "rating": stmt.excluded.rating,
            "title": func.coalesce(stmt.excluded.title, UserMovie.title),
            "poster_path": func.coalesce(stmt.excluded.poster_path, UserMovie.poster_path),
            "runtime": func.coalesce(stmt.excluded.runtime, UserMovie.runtime),
            "updated_at": now,
        },
    ).returning(UserMovie)

    res = await db.execute(stmt)
    saved = res.scalar_one()
    await db.commit()
    return saved


async def delete_swipe(db: AsyncSession, user_id: int, movie_id: int) -> bool:
    res = await db.execute(
        delete(UserMovie)
        .where(UserMovie.user_id == user_id, UserMovie.movie_id == movie_id)
        .returning(UserMovie.id)
    )
    deleted_id = res.scalar_one_or_none()
    await db.commit()
    return deleted_id is not None


async def get_swiped_movie_ids(db: AsyncSession, user_id: int) -> set[int]:
    res = await db.execute(
        select(UserMovie.movie_id).where(UserMovie.user_id == user_id)
    )
    return {row[0] for row in res.all()}
