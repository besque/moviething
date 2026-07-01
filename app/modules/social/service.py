from app.modules.social.models import Follow, FeedItem
from app.modules.social.repository import  get_feed ,create_feed_item , get_followers, follow_user, unfollow_user

async def follow(db,follower_id,following_id):
    following = Follow(
        follower_id = follower_id,
        following_id = following_id
    )
    
    return await follow_user(db,following)

async def unfollow(db,follower_id,following_id):
    
    return await unfollow_user(db,follower_id,following_id)

async def push_to_feed(db , actor_id, movie_id, action_type):
    followers = await get_followers(db,actor_id)
    
    for follower in followers:
        
        feed_item = FeedItem( 
        user_id = follower.follower_id,
        actor_id = actor_id,
        movie_id = movie_id,
        action_type = action_type
        )
        
        await create_feed_item(db,feed_item)
    
async def load_feed(db,user_id):
    return await get_feed(db,user_id)