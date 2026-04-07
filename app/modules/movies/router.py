from fastapi import APIRouter, Depends, HTTPException
from app.modules.movies import service
from app.modules.movies.schemas import MovieDetail

router = APIRouter()

@router.get("/movies/{movie_id}", response_model=MovieDetail)
async def get_movie(movie_id):
    return await service.get_movie(movie_id)
    