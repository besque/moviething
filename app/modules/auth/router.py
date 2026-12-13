from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.auth import repository, service
from app.modules.auth.schemas import LoginRequest, RegisterRequest, TokenResponse, UserOut

router = APIRouter()


@router.post("/register", response_model=UserOut)
async def register(data: RegisterRequest, db: AsyncSession = Depends(get_db)):
    existing_email = await repository.get_user_by_email(db, data.email)
    if existing_email:
        raise HTTPException(status_code=400, detail="email already exists, please login")

    existing_username = await repository.get_user_by_username(db, data.username)
    if existing_username:
        raise HTTPException(status_code=400, detail="username is taken, please pick a different one")

    hashed_password = service.hash_password(data.password)
    try:
        return await repository.create_user(db, data.username, data.email, hashed_password)
    except IntegrityError:
        raise HTTPException(status_code=409, detail="Email or username already exists")


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    user = await repository.get_user_by_email(db, data.email)
    if not user or not service.verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = service.create_access_token(user.id)
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        username=user.username,
    )

        
    
    
    