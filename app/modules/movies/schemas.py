from pydantic import BaseModel

class MovieDetail(BaseModel):
    title : str
    overview : str
    language : str
    release_date : str
    runtime : int 
    genre : list[str]
    cast : list[str]
    poster_url : str
    backdrop_url: str | None = None
    
     