from app.core.celery import celery_app
from app.modules.swipe.models import UserMovie
from app.modules.social.models import Follow , TasteSimilarity
from app.modules.auth.models import User
from app.core.database import SyncSessionLocal
from app.core.config import settings
from sqlalchemy import select
from itertools import combinations
import redis
import json 





@celery_app.task
def compute_recommendations(user_id):
    
    with SyncSessionLocal() as db:
        results = db.execute(
            select(UserMovie).where(UserMovie.user_id == user_id)
        ).scalars().all()
    
        my_following = db.execute(
            select(Follow.following_id).where(Follow.follower_id == user_id)
        ).scalars().all()
        my_following = set(my_following)
        
        if not results:
            return
        
        my_ratings = {r.movie_id : r.rating for r in results if r.rating}
        
        if not my_ratings:
            return
    
        scores = {}
        
        for movie_id in my_ratings.keys():
            other_ratings = db.execute(
                select(UserMovie).where(
                    UserMovie.movie_id == movie_id,
                    UserMovie.user_id != user_id,
                    UserMovie.rating != None
                )
            ).scalars().all()
            
            for user in other_ratings:
                weight = 1.5 if user.user_id in my_following else 1.0
                
                their_ratings = db.execute(
                    select(UserMovie).where(
                        UserMovie.user_id == user.user_id,
                        UserMovie.rating != None,
                        UserMovie.movie_id.notin_(my_ratings.keys())
                    )
                ).scalars().all()
                
                for movie in their_ratings:
                    if movie.movie_id not in scores:
                        scores[movie.movie_id] = 0
                    scores[movie.movie_id] += float(movie.rating) * weight
                    
        scores = sorted(scores.items(), key = lambda x : x[1], reverse=True)
    
        to_recommend = [movie_id for movie_id,score in scores[:20]]
        
        
        r = redis.from_url(settings.REDIS_URL, decode_responses=True)
        r.set(f"recommendations:{user_id}", json.dumps(to_recommend), ex=60*60*24)
        
    pass

@celery_app.task
def compute_taste_similarity():
    with SyncSessionLocal() as db:
        rated_users = db.execute(
            select(UserMovie.user_id).where(UserMovie.rating != None).distinct()
        ).scalars().all()
        
        pairs = list(combinations(rated_users,2))
        
        db.execute(TasteSimilarity.__table__.delete())
        
        for user_a, user_b, in pairs:
            user_a_movies = db.execute(
                select(UserMovie.movie_id).where(UserMovie.user_id==user_a)
            ).scalars().all()
            user_b_movies = db.execute(
                select(UserMovie.movie_id).where(UserMovie.user_id==user_b)
            ).scalars().all()
            
            common_movies = set(user_a_movies) & set(user_b_movies)
            
            if len(common_movies) < 2 :
                continue
            
            user_a_ratings = db.execute(
                select(UserMovie.rating).where(UserMovie.user_id == user_a, UserMovie.movie_id.in_(common_movies))
            ).scalars().all()
            
            user_b_ratings = db.execute(
                select(UserMovie.rating).where(UserMovie.user_id == user_b, UserMovie.movie_id.in_(common_movies))
            ).scalars().all()
            
            diffs = [ abs(a-b) for a,b in zip(user_a_ratings, user_b_ratings) ]
            avg_diff = sum(diffs)/len(diffs)
            
            score = 1/(1+avg_diff)
            
            similarity = TasteSimilarity(
                user_id_a = user_a,
                user_id_b = user_b,
                score=score
            )
            
            db.add(similarity)
        db.commit()
            
        
    pass

@celery_app.task
def backfill_movie_metadata():
    import httpx
    with SyncSessionLocal() as db:
        rows = db.execute(
            select(UserMovie).where(
                (UserMovie.title == None) | (UserMovie.poster_path == None)
            )
        ).scalars().all()
        print(f"Backfilling {len(rows)} rows")

        for row in rows:
            try:
                resp = httpx.get(
                    f"https://api.themoviedb.org/3/movie/{row.movie_id}",
                    params={"api_key": settings.TMDB_API_KEY}
                )
                data = resp.json()
                row.title       = data.get("title")
                row.poster_path = data.get("poster_path")
                row.runtime     = data.get("runtime")
                print(f"✓ {row.movie_id} → {row.title}")
            except Exception as e:
                print(f"✗ {row.movie_id} → {e}")

        db.commit()
        
# if __name__ == "__main__":
#     backfill_movie_metadata()