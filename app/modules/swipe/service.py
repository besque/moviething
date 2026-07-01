from app.modules.swipe.models import UserMovie
from app.modules.swipe.repository import save_swipe, get_swiped_movie_ids
from app.modules.social.service import push_to_feed
from app.modules.movies.service import discover_movies as fetch_discover_page
from app.tasks import compute_recommendations

async def record_swipe(user_id, movie_id, status, swipe_mode, rating, title, poster_path, runtime, db):
    
    
    saved = await save_swipe(db, user_id, movie_id, status, swipe_mode, rating, title, poster_path, runtime)
    
    if status == "watched":
        await push_to_feed(db, user_id, movie_id, status)

    # compute_recommendations.delay(user_id)
    
    return saved


async def get_swipe_queue(db, user_id, genre_id: int | None = None, start_page: int = 1, target: int = 20):
    swiped_ids = await get_swiped_movie_ids(db, user_id)

    queue = []
    seen_in_queue = set()
    page = start_page
    max_pages = start_page + 10  # safety cap per call, not absolute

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