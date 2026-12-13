from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.social.models import ActionEnum, Follow
from app.modules.social.repository import (
    create_feed_items_batch,
    follow_user,
    get_feed,
    get_followers,
    unfollow_user,
)


async def follow(db: AsyncSession, follower_id: int, following_id: int):
    following = Follow(
        follower_id=follower_id,
        following_id=following_id,
    )
    return await follow_user(db, following)


async def unfollow(db: AsyncSession, follower_id: int, following_id: int):
    return await unfollow_user(db, follower_id, following_id)


async def push_to_feed(
    db: AsyncSession,
    actor_id: int,
    movie_id: int,
    action_type: ActionEnum | str,
):
    action = ActionEnum(action_type)
    followers = await get_followers(db, actor_id)
    follower_ids = list(dict.fromkeys(follower.follower_id for follower in followers))
    if not follower_ids:
        return
    await create_feed_items_batch(db, follower_ids, actor_id, movie_id, action)


async def load_feed(db: AsyncSession, user_id: int, limit: int = 50, offset: int = 0):
    return await get_feed(db, user_id, limit=limit, offset=offset)
