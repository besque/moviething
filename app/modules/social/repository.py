from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.auth.models import User
from app.modules.social.models import ActionEnum, FeedItem, Follow
from app.modules.swipe.models import UserMovie


async def user_exists(db: AsyncSession, user_id: int) -> bool:
    res = await db.execute(select(User.id).where(User.id == user_id))
    return res.scalar_one_or_none() is not None


async def follow_user(db: AsyncSession, follow: Follow) -> Follow:
    stmt = (
        pg_insert(Follow)
        .values(
            follower_id=follow.follower_id,
            following_id=follow.following_id,
        )
        .on_conflict_do_nothing(index_elements=["follower_id", "following_id"])
    )
    await db.execute(stmt)
    await db.commit()

    res = await db.execute(
        select(Follow).where(
            Follow.follower_id == follow.follower_id,
            Follow.following_id == follow.following_id,
        )
    )
    return res.scalar_one()


async def unfollow_user(db: AsyncSession, follower_id: int, following_id: int):
    res = await db.execute(
        select(Follow).where(
            Follow.follower_id == follower_id,
            Follow.following_id == following_id,
        )
    )
    follow = res.scalar_one_or_none()

    if follow:
        await db.delete(follow)
        await db.commit()

    return {"unfollowed": following_id}


async def get_followers(db: AsyncSession, user_id: int):
    res = await db.execute(select(Follow).where(Follow.following_id == user_id))
    return res.scalars().all()


async def create_feed_items_batch(
    db: AsyncSession,
    follower_ids: list[int],
    actor_id: int,
    movie_id: int,
    action_type: ActionEnum,
) -> None:
    if not follower_ids:
        return

    now = datetime.now(timezone.utc)
    existing_res = await db.execute(
        select(FeedItem).where(
            FeedItem.user_id.in_(follower_ids),
            FeedItem.actor_id == actor_id,
            FeedItem.action_type == action_type,
            FeedItem.movie_id == movie_id,
        )
    )
    existing_items = existing_res.scalars().all()
    existing_user_ids: set[int] = set()
    for item in existing_items:
        item.created_at = now
        existing_user_ids.add(item.user_id)

    new_items = [
        FeedItem(
            user_id=fid,
            actor_id=actor_id,
            movie_id=movie_id,
            action_type=action_type,
            created_at=now,
        )
        for fid in follower_ids
        if fid not in existing_user_ids
    ]
    if new_items:
        db.add_all(new_items)

    await db.commit()


async def get_feed(
    db: AsyncSession,
    user_id: int,
    limit: int = 50,
    offset: int = 0,
):
    result = await db.execute(
        select(
            FeedItem,
            User.username.label("actor_username"),
            User.avatar_url.label("actor_avatar"),
            UserMovie.title.label("movie_title"),
            UserMovie.poster_path.label("movie_poster_path"),
            UserMovie.rating.label("rating"),
        )
        .join(User, User.id == FeedItem.actor_id)
        .outerjoin(
            UserMovie,
            (UserMovie.user_id == FeedItem.actor_id)
            & (UserMovie.movie_id == FeedItem.movie_id),
        )
        .where(FeedItem.user_id == user_id)
        .order_by(FeedItem.created_at.desc())
        .limit(limit)
        .offset(offset)
    )
    rows = result.all()
    return [
        {
            "id": row.FeedItem.id,
            "user_id": row.FeedItem.user_id,
            "actor_id": row.FeedItem.actor_id,
            "actor_username": row.actor_username,
            "actor_avatar": row.actor_avatar,
            "action_type": row.FeedItem.action_type,
            "movie_id": row.FeedItem.movie_id,
            "movie_title": row.movie_title,
            "movie_poster_path": row.movie_poster_path,
            "rating": float(row.rating) if row.rating is not None else None,
            "created_at": row.FeedItem.created_at,
        }
        for row in rows
    ]


