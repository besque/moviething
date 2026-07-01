from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.social.models import Follow, FeedItem
from app.modules.auth.models import User
from app.modules.swipe.models import UserMovie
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
            (UserMovie.user_id == FeedItem.actor_id) &
            (UserMovie.movie_id == FeedItem.movie_id)
        )
        .where(FeedItem.user_id == user_id)
        .order_by(FeedItem.created_at.desc())
        .limit(50)
    )
    rows = result.all()
    return [
        {
            "id":                row.FeedItem.id,
            "user_id":           row.FeedItem.user_id,
            "actor_id":          row.FeedItem.actor_id,
            "actor_username":    row.actor_username,
            "actor_avatar":      row.actor_avatar,
            "action_type":       row.FeedItem.action_type,
            "movie_id":          row.FeedItem.movie_id,
            "movie_title":       row.movie_title,
            "movie_poster_path": row.movie_poster_path,
            "rating":            float(row.rating) if row.rating else None,
            "created_at":        row.FeedItem.created_at,
        }
        for row in rows
    ]

