from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.modules.auth.models import User

async def get_user_by_email(db, email):
    res= await db.execute(select(User).where(User.email==email))
    
    return res.scalar_one_or_none()

async def get_user_by_username(db, username):
    res = await db.execute(
        select(User).where(User.username==username)
    )
    
    return res.scalar_one_or_none()

async def create_user(db,username,email,hashed_password):
    user = User(username=username, email=email, hashed_password=hashed_password)
    db.add(user)
    
    await db.commit()
    await db.refresh(user)
    
    return user

async def get_user_by_id(db,user_id):
    res= await db.execute(select(User).where(User.id==user_id))
    
    return res.scalar_one_or_none()