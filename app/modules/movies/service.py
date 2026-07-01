import httpx
import json
import redis as redis_lib
from app.core.config import settings
from app.core.redis import redis_client



async def fetch_from_tmdb(movie_id): 
    url = f"https://api.themoviedb.org/3/movie/{movie_id}?api_key={settings.TMDB_API_KEY}"
    async with httpx.AsyncClient() as client:
        response = await client.get(url) 
        return response.json()
    
async def fetch_cast_from_tmdb(movie_id): 
    url = f"https://api.themoviedb.org/3/movie/{movie_id}/credits?api_key={settings.TMDB_API_KEY}"
    async with httpx.AsyncClient() as client:
        response = await client.get(url) 
        return response.json()
    
async def get_movie(movie_id):
    key= f"movie:{movie_id}"
    ttl = 86400
    cached = await redis_client.get(key)
    if cached:
        print(f"CACHE HIT for movie {movie_id}")
        return json.loads(cached)
    else:
        print(f"CACHE MISS for movie {movie_id}")
        raw = await fetch_from_tmdb(movie_id)
        raw_cast = await fetch_cast_from_tmdb(movie_id)
        data = normalize_values(raw,raw_cast)
        await redis_client.set(key,json.dumps(data), ex=ttl)
        return data

def normalize_values(data : dict , cast_data: dict) -> dict:
    base_url = "https://image.tmdb.org/t/p/w500"
    return {
        "title": data["title"],
        "overview": data["overview"],
        "release_date": data["release_date"],
        "runtime": data["runtime"],
        "language": data["original_language"],
        "genre": [g["name"] for g in data["genres"]],
        "poster_url":  base_url + data["poster_path"],
        "cast": [f"{c['name']} as {c['character']}" for c in cast_data["cast"][:10]],
        "backdrop_url": "https://image.tmdb.org/t/p/w1280" + data["backdrop_path"] if data.get("backdrop_path") else None,
    }
    
async def search_movies(query : str):
    url = f"https://api.themoviedb.org/3/search/movie?api_key={settings.TMDB_API_KEY}&query={query}"
    async with httpx.AsyncClient() as client:
        response = await client.get(url)
        data = response.json()
        
        return data["results"][:10]

async def discover_movies(genre_id: int | None, page: int) -> list[dict]:
    cache_key = f"discover:genre={genre_id}:page={page}"
    r = redis_lib.from_url(settings.REDIS_URL, decode_responses=True)
    cached = r.get(cache_key)
    if cached:
        return json.loads(cached)

    if genre_id:
        url = (
            f"https://api.themoviedb.org/3/discover/movie"
            f"?api_key={settings.TMDB_API_KEY}"
            f"&with_genres={genre_id}&page={page}&sort_by=popularity.desc"
        )
    else:
        url = (
            f"https://api.themoviedb.org/3/movie/popular"
            f"?api_key={settings.TMDB_API_KEY}&page={page}"
        )

    async with httpx.AsyncClient() as client:
        resp = await client.get(url)
        data = resp.json()

    movies = [
        {
            "id": m["id"],
            "title": m["title"],
            "poster_path": m.get("poster_path"),
            "release_date": m.get("release_date", ""),
            "vote_average": m.get("vote_average", 0),
        }
        for m in data.get("results", [])
    ]

    r.setex(cache_key, 3600, json.dumps(movies))
    return movies