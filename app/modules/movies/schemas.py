from pydantic import BaseModel


class MovieDetail(BaseModel):
    title: str
    overview: str
    language: str
    release_date: str
    runtime: int | None = None
    genre: list[str]
    cast: list[str]
    poster_url: str | None = None
    poster_path: str | None = None
    backdrop_url: str | None = None
