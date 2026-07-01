from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.social.models import Follow, FeedItem
from sqlalchemy import select

async def follow_user(db : AsyncSession ,follow : Follow) -> Follow:
    
    res = await db.execute(
        select(Follow).where(
            Follow.follower_id == follow.follower_id,
            Follow.following_id == follow.following_id
        )
    )
    existing = res.scalar_one_or_none()
    
    if existing :
        return existing
        
    db.add(follow)
    await db.commit()
    await db.refresh(follow)
    
    return follow

async def unfollow_user(db : AsyncSession ,follower_id, following_id):
    
    res = await db.execute(
        select(Follow).where(Follow.follower_id==follower_id, Follow.following_id==following_id)
    )
    follow= res.scalar_one_or_none()
    
    if follow:
        await db.delete(follow)
        await db.commit()

    return {"unfollowed" : following_id}

async def get_followers(db: AsyncSession, user_id : int):
    res = await db.execute(
        select(Follow).where(Follow.following_id==user_id)
    )

    return  res.scalars().all()

async def create_feed_item(db:AsyncSession, feed_item : FeedItem):
    db.add(feed_item)
    await db.commit()
    
async def get_feed(db,user_id):
    content = await db.execute(
        select(FeedItem).where(FeedItem.user_id == user_id).order_by(FeedItem.created_at.desc())
    )

    return content.scalars().all()

