from fastapi import APIRouter, Depends, Query
from app.modules.movies import service
from app.modules.movies.schemas import MovieDetail
from app.modules.auth.service import get_current_user

router = APIRouter()


@router.get("/movies/search")
async def search_movies(
    q: str = Query(..., min_length=1),
    current_user=Depends(get_current_user),
):
    return await service.search_movies(q)


@router.get("/movies/discover")
async def discover_movies(
    genre_id: int | None = None,
    page: int = Query(default=1, ge=1, le=500),
    current_user=Depends(get_current_user),
):
    return await service.discover_movies(genre_id, page)


@router.get("/movies/{movie_id}", response_model=MovieDetail)
async def get_movie(
    movie_id: int,
    current_user=Depends(get_current_user),
):
    return await service.get_movie(movie_id)
