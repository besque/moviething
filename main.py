from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.modules.auth.router import router as auth_router
from app.modules.movies.router import router as movies_router
from app.modules.swipe.router import router as swipe_router
from app.modules.social.router import router as social_router
from app.modules.users.router import router as users_router

app = FastAPI(title="moviething")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://moviething.vercel.app",  # placeholder 
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/auth", tags=["auth"])
app.include_router(movies_router, prefix="/api", tags=["movies"])
app.include_router(swipe_router, prefix="/api", tags=["swipe"])
app.include_router(social_router, prefix="/api/social", tags=["social"])
app.include_router(users_router, prefix="/api", tags=["users"])

@app.get("/health")
async def health():
    return {"status": "ok"}