from app.modules.swipe.models import UserMovie
from app.modules.swipe.repository import save_swipe
from app.modules.social.service import push_to_feed
from app.tasks import compute_recommendations

async def record_swipe(user_id, movie_id, status, swipe_mode, rating, title, poster_path, runtime, db):
    
    
    saved = await save_swipe(db, user_id, movie_id, status, swipe_mode, rating, title, poster_path, runtime)
    
    await push_to_feed(db,user_id, movie_id, status)

    compute_recommendations.delay(user_id)
    
    return saved
