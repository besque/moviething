from fastapi import APIRouter, Depends, HTTPException
from app.modules.movies import service
from app.modules.movies.schemas import MovieDetail
from app.modules.auth.service import get_current_user
from app.core.config import settings
import httpx

router = APIRouter()

@router.get("/movies/search")
async def search_movies( q : str):
    return await service.search_movies(q)



@router.get("/movies/discover")
async def discover_movies(current_user=Depends(get_current_user)):
    import redis as redis_lib
    import json
    r = redis_lib.from_url(settings.REDIS_URL, decode_responses=True)
    cached = r.get(f"recommendations:{current_user.id}")
    if cached:
        ids = json.loads(cached)
        return {"movie_ids": ids, "source": "recommendations"}
    
    # fallback to TMDB popular
    url = f"https://api.themoviedb.org/3/movie/popular?api_key={settings.TMDB_API_KEY}"
    async with httpx.AsyncClient() as client:
        response = await client.get(url)
        data = response.json()
        ids = [m["id"] for m in data.get("results", [])[:20]]
        return {"movie_ids": ids, "source": "popular"}


@router.get("/movies/{movie_id}", response_model=MovieDetail)
async def get_movie(movie_id):
    return await service.get_movie(movie_id)