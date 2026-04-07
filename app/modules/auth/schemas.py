from pydantic import BaseModel, EmailStr

class RegisterRequest(BaseModel):
    username : str
    email : EmailStr
    password : str
    
    
class LoginRequest(BaseModel):
    email : EmailStr
    password : str

class UserOut(BaseModel):
    id : int
    username : str
    email : EmailStr
    
    model_config = {"from_attributes": True}

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"