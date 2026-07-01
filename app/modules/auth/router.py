from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.auth import service
from app.modules.auth.schemas import RegisterRequest, UserOut, LoginRequest, TokenResponse
from app.modules.auth import repository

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
    return await repository.create_user(db, data.username, data.email, hashed_password)


@router.post("/login")
async def login(data : LoginRequest, db : AsyncSession = Depends(get_db)):
    user = await repository.get_user_by_email(db, data.email)
    if not user : 
        raise HTTPException(status_code=401, detail="email not found, make sure to register first")
    
        
    if service.verify_password(data.password, user.hashed_password):
        
        token = service.create_access_token(user.id)
        
        return {"access_token" : token, "username":user.username}
    else:
        raise HTTPException(status_code=401, detail="password not matching, please enter the correct password")
        
    
    
    