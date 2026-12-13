from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.modules.swipe.models import StatusEnum, SwipeModeEnum


class SwipeRequest(BaseModel):
    movie_id: int
    status: StatusEnum
    swipe_mode: SwipeModeEnum
    rating: float | None = Field(default=None, ge=0.5, le=5.0)
    title: str | None = None
    poster_path: str | None = None
    runtime: int | None = None

    @field_validator("rating")
    @classmethod
    def validate_rating_increment(cls, v: float | None) -> float | None:
        if v is None:
            return None
        if round(v * 2) != v * 2:
            raise ValueError("Rating must be in 0.5 increments")
        return v


class MovieResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    movie_id: int
    status: StatusEnum
    rating: float | None = None
