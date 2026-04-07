from fastapi import FastAPI
from app.modules.auth.router import router as auth_router
from app.modules.movies.router import router as movies_router


app = FastAPI(title="moviething")

app.include_router(auth_router, prefix="/api/auth", tags=["auth"])
app.include_router(movies_router, prefix="/api", tags=["movies"])

@app.get("/health")
async def health():
    return {"status": "ok"}

