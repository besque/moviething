from pydantic import BaseModel
from app.modules.swipe.models import StatusEnum, SwipeModeEnum

class SwipeRequest(BaseModel):
    movie_id : int
    status : StatusEnum
    swipe_mode : SwipeModeEnum
    rating : float | None
    title : str | None
    poster_path : str | None
    runtime : int | None
    
class MovieResponse(BaseModel):
    movie_id : int
    status : StatusEnum
    rating : float | None
    
    