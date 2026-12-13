import json
import logging
import httpx
from fastapi import HTTPException
from app.core.config import settings
from app.core.redis import redis_client

logger = logging.getLogger(__name__)

TMDB_BASE_URL = "https://api.themoviedb.org/3"
TMDB_TIMEOUT = 10.0
_http_client: httpx.AsyncClient | None = None


def get_http_client() -> httpx.AsyncClient:
    """Return a shared reusable AsyncClient with timeout configured."""
    global _http_client
    if _http_client is None or _http_client.is_closed:
        _http_client = httpx.AsyncClient(timeout=TMDB_TIMEOUT)
    return _http_client


async def _cache_get(key: str) -> str | None:
    try:
        return await redis_client.get(key)
    except Exception as exc:
        logger.warning("Redis GET failed for key %s: %s", key, exc)
        return None


async def _cache_set(key: str, value: str, ex: int) -> None:
    try:
        await redis_client.set(key, value, ex=ex)
    except Exception as exc:
        logger.warning("Redis SET failed for key %s: %s", key, exc)


async def _tmdb_get(path: str, params: dict | None = None) -> dict:
    client = get_http_client()
    query_params = {"api_key": settings.TMDB_API_KEY, **(params or {})}
    try:
        response = await client.get(f"{TMDB_BASE_URL}{path}", params=query_params)
        response.raise_for_status()
        return response.json()
    except httpx.HTTPStatusError as exc:
        status_code = exc.response.status_code
        if status_code == 404:
            raise HTTPException(status_code=404, detail="Movie not found")
        if status_code == 429:
            raise HTTPException(
                status_code=503,
                detail="Movie service rate limit exceeded, please try again later",
            )
        raise HTTPException(status_code=502, detail="Upstream movie service error")
    except (httpx.TimeoutException, httpx.RequestError) as exc:
        logger.warning("TMDB request error for %s: %s", path, exc)
        raise HTTPException(status_code=503, detail="Unable to reach movie service")


async def fetch_from_tmdb(movie_id: int) -> dict:
    return await _tmdb_get(
        f"/movie/{movie_id}",
        params={"append_to_response": "credits"},
    )


def normalize_values(data: dict, cast_data: dict | None = None) -> dict:
    poster_path = data.get("poster_path")
    backdrop_path = data.get("backdrop_path")
    credits = cast_data if cast_data is not None else (data.get("credits") or {})
    return {
        "title": data.get("title") or "",
        "overview": data.get("overview") or "",
        "release_date": data.get("release_date") or "",
        "runtime": data.get("runtime"),
        "language": data.get("original_language") or "",
        "genre": [g["name"] for g in (data.get("genres") or []) if g.get("name")],
        "poster_path": poster_path,
        "poster_url": f"https://image.tmdb.org/t/p/w500{poster_path}" if poster_path else None,
        "cast": [
            f"{c['name']} as {c['character']}" if c.get("character") else c["name"]
            for c in (credits.get("cast") or [])[:10]
            if c.get("name")
        ],
        "backdrop_url": f"https://image.tmdb.org/t/p/w1280{backdrop_path}" if backdrop_path else None,
    }


def _normalize_movie_summary(movie: dict) -> dict:
    return {
        "id": movie["id"],
        "title": movie.get("title") or "",
        "poster_path": movie.get("poster_path"),
        "release_date": movie.get("release_date") or "",
        "vote_average": movie.get("vote_average") or 0,
    }


async def get_movie(movie_id: int) -> dict:
    key = f"movie:{movie_id}"
    ttl = 86400
    cached = await _cache_get(key)
    if cached:
        data = json.loads(cached)
        if "poster_path" in data:
            return data

    raw = await fetch_from_tmdb(movie_id)
    data = normalize_values(raw)
    await _cache_set(key, json.dumps(data), ex=ttl)
    return data


async def search_movies(query: str) -> list[dict]:
    normalized_query = query.strip()
    if not normalized_query:
        return []

    cache_key = f"search:{normalized_query.lower()}"
    cached = await _cache_get(cache_key)
    if cached:
        return json.loads(cached)

    data = await _tmdb_get("/search/movie", params={"query": normalized_query})
    movies = [_normalize_movie_summary(m) for m in (data.get("results") or [])[:10]]
    await _cache_set(cache_key, json.dumps(movies), ex=900)
    return movies


async def discover_movies(genre_id: int | None, page: int) -> list[dict]:
    cache_key = f"discover:genre={genre_id}:page={page}"
    cached = await _cache_get(cache_key)
    if cached:
        return json.loads(cached)

    if genre_id is not None:
        data = await _tmdb_get(
            "/discover/movie",
            params={
                "with_genres": genre_id,
                "page": page,
                "sort_by": "popularity.desc",
            },
        )
    else:
        data = await _tmdb_get("/movie/popular", params={"page": page})

    movies = [_normalize_movie_summary(m) for m in (data.get("results") or [])]
    await _cache_set(cache_key, json.dumps(movies), ex=3600)
    return movies
