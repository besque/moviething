from collections import defaultdict
from itertools import combinations
import json
import logging

import httpx
import redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.celery import celery_app
from app.core.config import settings
from app.core.database import SyncSessionLocal
from app.core.redis import redis_client
from app.modules.social.models import Follow, TasteSimilarity
from app.modules.swipe.models import UserMovie

logger = logging.getLogger(__name__)

RECOMMENDATION_TTL_SECONDS = 60 * 60 * 24
RECOMMENDATION_LIMIT = 20
TMDB_TIMEOUT_SECONDS = 10.0
BACKFILL_BATCH_SIZE = 25


def _pair_similarity(
    ratings_a: dict[int, float],
    ratings_b: dict[int, float],
    min_shared: int = 2,
) -> float:
    """Compute shrunk mean-centered cosine similarity (with agreement fallback)."""
    common = [m for m in ratings_a if m in ratings_b]
    n = len(common)
    if n < min_shared:
        return 0.0

    shrinkage = n / (n + 5.0)
    mean_a = sum(ratings_a.values()) / len(ratings_a)
    mean_b = sum(ratings_b.values()) / len(ratings_b)

    num = sum((ratings_a[m] - mean_a) * (ratings_b[m] - mean_b) for m in common)
    den_a = sum((ratings_a[m] - mean_a) ** 2 for m in common) ** 0.5
    den_b = sum((ratings_b[m] - mean_b) ** 2 for m in common) ** 0.5
    den = den_a * den_b

    if den > 0:
        cos = max(-1.0, min(1.0, num / den))
        return max(0.0, cos) * shrinkage

    avg_diff = sum(abs(ratings_a[m] - ratings_b[m]) for m in common) / n
    return (1.0 / (1.0 + avg_diff)) * shrinkage


def rank_recommendations(
    user_movies: list[tuple[int, float | None]],
    following_ids: set[int],
    similarity_scores: dict[int, float],
    candidate_ratings: list[tuple[int, int, float]],
    limit: int = RECOMMENDATION_LIMIT,
) -> list[int]:
    """Pure recommendation scorer using taste similarity + 1.5x follow weight."""
    excluded_movie_ids = {movie_id for movie_id, _ in user_movies}
    my_ratings = {
        movie_id: float(rating)
        for movie_id, rating in user_movies
        if rating is not None
    }

    if not my_ratings and not following_ids:
        return []

    by_user: dict[int, dict[int, float]] = defaultdict(dict)
    for other_user_id, movie_id, rating in candidate_ratings:
        if rating is not None:
            by_user[other_user_id][movie_id] = float(rating)

    weighted_sum: dict[int, float] = defaultdict(float)
    weight_sum: dict[int, float] = defaultdict(float)

    for other_user_id, other_ratings in by_user.items():
        sim = similarity_scores.get(other_user_id)
        if sim is None:
            sim = _pair_similarity(my_ratings, other_ratings, min_shared=1) if my_ratings else 0.0
            if sim <= 0.0 and other_user_id in following_ids:
                sim = 0.2

        if sim <= 0.0:
            continue

        weight = sim * (1.5 if other_user_id in following_ids else 1.0)
        for movie_id, rating in other_ratings.items():
            if movie_id in excluded_movie_ids:
                continue
            weighted_sum[movie_id] += rating * weight
            weight_sum[movie_id] += weight

    scored = [
        (movie_id, weighted_sum[movie_id] / (weight_sum[movie_id] + 0.5), weight_sum[movie_id])
        for movie_id in weighted_sum
        if weight_sum[movie_id] > 0
    ]
    scored.sort(key=lambda item: (item[1], item[2]), reverse=True)
    return [movie_id for movie_id, _, _ in scored[:limit]]


def compute_recommendations_sync(db, user_id: int) -> list[int]:
    """Compute top recommendations synchronously and cache in Redis."""
    user_movies = db.execute(
        select(UserMovie.movie_id, UserMovie.rating).where(UserMovie.user_id == user_id)
    ).all()
    following_ids = set(
        db.execute(
            select(Follow.following_id).where(Follow.follower_id == user_id)
        ).scalars().all()
    )

    my_ratings = {m for m, r in user_movies if r is not None}
    if not my_ratings and not following_ids:
        return []

    sim_rows = db.execute(
        select(TasteSimilarity.user_id_a, TasteSimilarity.user_id_b, TasteSimilarity.score).where(
            (TasteSimilarity.user_id_a == user_id) | (TasteSimilarity.user_id_b == user_id)
        )
    ).all()
    similarity_scores = {
        (b if a == user_id else a): float(score)
        for a, b, score in sim_rows
        if score is not None and score > 0
    }

    overlap_users: set[int] = set()
    if my_ratings:
        overlap_users = set(
            db.execute(
                select(UserMovie.user_id)
                .where(
                    UserMovie.movie_id.in_(my_ratings),
                    UserMovie.user_id != user_id,
                    UserMovie.rating.is_not(None),
                )
                .distinct()
            ).scalars().all()
        )

    candidate_user_ids = (set(similarity_scores.keys()) | following_ids | overlap_users) - {user_id}
    if not candidate_user_ids:
        return []

    candidate_ratings = db.execute(
        select(UserMovie.user_id, UserMovie.movie_id, UserMovie.rating).where(
            UserMovie.user_id.in_(candidate_user_ids),
            UserMovie.rating.is_not(None),
        )
    ).all()

    to_recommend = rank_recommendations(
        user_movies=user_movies,
        following_ids=following_ids,
        similarity_scores=similarity_scores,
        candidate_ratings=candidate_ratings,
    )

    try:
        r = redis.from_url(settings.REDIS_URL, decode_responses=True)
        r.set(
            f"recommendations:{user_id}",
            json.dumps(to_recommend),
            ex=RECOMMENDATION_TTL_SECONDS,
        )
    except Exception as exc:
        logger.warning("Failed to cache recommendations for user %s: %s", user_id, exc)

    return to_recommend


async def compute_recommendations_async(db: AsyncSession, user_id: int) -> list[int]:
    """Compute top recommendations asynchronously and cache in Redis."""
    user_movies = (
        await db.execute(
            select(UserMovie.movie_id, UserMovie.rating).where(UserMovie.user_id == user_id)
        )
    ).all()
    following_ids = set(
        (
            await db.execute(
                select(Follow.following_id).where(Follow.follower_id == user_id)
            )
        ).scalars().all()
    )

    my_ratings = {m for m, r in user_movies if r is not None}
    if not my_ratings and not following_ids:
        return []

    sim_rows = (
        await db.execute(
            select(TasteSimilarity.user_id_a, TasteSimilarity.user_id_b, TasteSimilarity.score).where(
                (TasteSimilarity.user_id_a == user_id) | (TasteSimilarity.user_id_b == user_id)
            )
        )
    ).all()
    similarity_scores = {
        (b if a == user_id else a): float(score)
        for a, b, score in sim_rows
        if score is not None and score > 0
    }

    overlap_users: set[int] = set()
    if my_ratings:
        overlap_users = set(
            (
                await db.execute(
                    select(UserMovie.user_id)
                    .where(
                        UserMovie.movie_id.in_(my_ratings),
                        UserMovie.user_id != user_id,
                        UserMovie.rating.is_not(None),
                    )
                    .distinct()
                )
            ).scalars().all()
        )

    candidate_user_ids = (set(similarity_scores.keys()) | following_ids | overlap_users) - {user_id}
    if not candidate_user_ids:
        return []

    candidate_ratings = (
        await db.execute(
            select(UserMovie.user_id, UserMovie.movie_id, UserMovie.rating).where(
                UserMovie.user_id.in_(candidate_user_ids),
                UserMovie.rating.is_not(None),
            )
        )
    ).all()

    to_recommend = rank_recommendations(
        user_movies=user_movies,
        following_ids=following_ids,
        similarity_scores=similarity_scores,
        candidate_ratings=candidate_ratings,
    )

    try:
        await redis_client.set(
            f"recommendations:{user_id}",
            json.dumps(to_recommend),
            ex=RECOMMENDATION_TTL_SECONDS,
        )
    except Exception as exc:
        logger.warning("Failed to cache recommendations for user %s: %s", user_id, exc)

    return to_recommend


@celery_app.task
def compute_recommendations(user_id: int) -> list[int]:
    with SyncSessionLocal() as db:
        return compute_recommendations_sync(db, user_id)


@celery_app.task
def compute_taste_similarity() -> int:
    with SyncSessionLocal() as db:
        rows = db.execute(
            select(UserMovie.user_id, UserMovie.movie_id, UserMovie.rating).where(
                UserMovie.rating.is_not(None)
            )
        ).all()

        users_ratings: dict[int, dict[int, float]] = defaultdict(dict)
        for uid, movie_id, rating in rows:
            if rating is not None:
                users_ratings[uid][movie_id] = float(rating)

        user_ids = sorted(users_ratings.keys())
        min_shared = 2 if len(user_ids) < 10 else 3

        db.execute(TasteSimilarity.__table__.delete())

        similarities: list[TasteSimilarity] = []
        for user_a, user_b in combinations(user_ids, 2):
            score = _pair_similarity(
                users_ratings[user_a],
                users_ratings[user_b],
                min_shared=min_shared,
            )
            if score <= 0.0:
                continue
            similarities.append(
                TasteSimilarity(
                    user_id_a=user_a,
                    user_id_b=user_b,
                    score=score,
                )
            )

        if similarities:
            db.add_all(similarities)
        db.commit()
        return len(similarities)


@celery_app.task
def backfill_movie_metadata() -> int:
    updated_count = 0
    with SyncSessionLocal() as db:
        rows = db.execute(
            select(UserMovie).where(UserMovie.title.is_(None))
        ).scalars().all()
        logger.info("Backfilling %d rows", len(rows))

        with httpx.Client(timeout=TMDB_TIMEOUT_SECONDS) as client:
            pending_in_batch = 0
            for row in rows:
                try:
                    resp = client.get(
                        f"https://api.themoviedb.org/3/movie/{row.movie_id}",
                        params={"api_key": settings.TMDB_API_KEY},
                    )
                    if resp.status_code == 429:
                        logger.warning("TMDB rate limit hit during backfill; stopping batch early")
                        break
                    resp.raise_for_status()
                    data = resp.json()
                    row.title = data.get("title") or ""
                    row.poster_path = data.get("poster_path")
                    row.runtime = data.get("runtime")
                    updated_count += 1
                    pending_in_batch += 1

                    if pending_in_batch >= BACKFILL_BATCH_SIZE:
                        db.commit()
                        pending_in_batch = 0
                except httpx.HTTPStatusError as exc:
                    logger.warning("HTTP error backfilling movie %s: %s", row.movie_id, exc)
                except (httpx.TimeoutException, httpx.RequestError) as exc:
                    logger.warning("Network error backfilling movie %s: %s", row.movie_id, exc)
                except Exception as exc:
                    logger.warning("Unexpected error backfilling movie %s: %s", row.movie_id, exc)

            if pending_in_batch > 0:
                db.commit()

    return updated_count
