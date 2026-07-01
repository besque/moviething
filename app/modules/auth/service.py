import bcrypt
from datetime import datetime, timedelta, timezone
from jose import jwt
from app.core.config import settings
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.modules.auth import repository

oauth2_scheme = HTTPBearer() 

async def get_current_user(credentials : HTTPAuthorizationCredentials = Depends(oauth2_scheme), db : AsyncSession = Depends(get_db)):
    token = credentials.credentials
    try :
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="invalid token")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="token expired or invalid token")
    # except jwt.InvalidTokenError:
    #     raise HTTPException(status_code=401, detail="invalid token")
    
    user = await repository.get_user_by_id(db, int(user_id))
    
    if not user:
        raise HTTPException(status_code=401, detail="user not found")
    
    return user
        

        
        
def hash_password(password):
    hashed= bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    
    return hashed

def verify_password(password, hashed):
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_access_token(user_id):
    payload={
        "sub": str(user_id),
        "exp" : datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    }
    
    return jwt.encode(payload, settings.SECRET_KEY, "HS256")

def decode_access_token(token):
    try:
        
        payload = jwt.decode(token, settings.SECRET_KEY, ["HS256"])
        return int(payload["sub"])
        
    except:
        print("token expired or tampered with")
        return None
    
