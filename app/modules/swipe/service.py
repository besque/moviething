import json
import logging

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.redis import redis_client
from app.modules.movies.service import discover_movies as fetch_discover_page
from app.modules.social.service import push_to_feed
from app.modules.swipe.models import StatusEnum
from app.modules.swipe.repository import delete_swipe, get_swiped_movie_ids, save_swipe
from app.tasks import compute_recommendations, compute_recommendations_async

logger = logging.getLogger(__name__)


async def _invalidate_and_trigger_recommendations(user_id: int) -> None:
    try:
        await redis_client.delete(f"recommendations:{user_id}")
    except Exception as exc:
        logger.warning("Redis DELETE failed for recommendations:%s: %s", user_id, exc)

    try:
        compute_recommendations.delay(user_id)
    except Exception as exc:
        logger.warning("Failed to enqueue compute_recommendations for user %s: %s", user_id, exc)


async def record_swipe(
    user_id: int,
    movie_id: int,
    status,
    swipe_mode,
    rating: float | None,
    title: str | None,
    poster_path: str | None,
    runtime: int | None,
    db: AsyncSession,
):
    saved = await save_swipe(
        db, user_id, movie_id, status, swipe_mode, rating, title, poster_path, runtime
    )

    status_value = status.value if isinstance(status, StatusEnum) else status
    if status_value in ("watched", "want_to_watch"):
        await push_to_feed(db, user_id, movie_id, status_value)
    if rating is not None and status_value != "skipped":
        await push_to_feed(db, user_id, movie_id, "rated")

    await _invalidate_and_trigger_recommendations(user_id)
    return saved


async def remove_swipe(db: AsyncSession, user_id: int, movie_id: int) -> bool:
    deleted = await delete_swipe(db, user_id, movie_id)
    if deleted:
        await _invalidate_and_trigger_recommendations(user_id)
    return deleted


async def get_recommendations(db: AsyncSession, user_id: int) -> list[int]:
    cache_key = f"recommendations:{user_id}"
    try:
        cached = await redis_client.get(cache_key)
        if cached is not None:
            return json.loads(cached)
    except Exception as exc:
        logger.warning("Redis GET failed for %s: %s", cache_key, exc)

    return await compute_recommendations_async(db, user_id)


async def get_swipe_queue(
    db: AsyncSession,
    user_id: int,
    genre_id: int | None = None,
    start_page: int = 1,
    target: int = 20,
):
    swiped_ids = await get_swiped_movie_ids(db, user_id)

    queue = []
    seen_in_queue = set()
    page = start_page
    max_pages = min(start_page + 10, 500)

    while len(queue) < target and page <= max_pages:
        batch = await fetch_discover_page(genre_id, page)
        if not batch:
            break

        for movie in batch:
            if movie["id"] not in swiped_ids and movie["id"] not in seen_in_queue:
                queue.append(movie)
                seen_in_queue.add(movie["id"])

        page += 1

    return {"movies": queue[:target], "next_page": page}
