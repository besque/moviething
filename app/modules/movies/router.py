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
async def discover_movies(
    genre_id: int | None = None,
    page: int = 1,
    current_user=Depends(get_current_user)
):
    movies = await service.discover_movies(genre_id, page)
    return movies


@router.get("/movies/{movie_id}", response_model=MovieDetail)
async def get_movie(movie_id):
    return await service.get_movie(movie_id)