import bcrypt
from datetime import datetime, timedelta, timezone
from jose import jwt
from app.core.config import settings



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