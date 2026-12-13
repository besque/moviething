from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


def _build_sync_database_url(database_url: str) -> str:
    """Convert an asyncpg database URL into a psycopg2-compatible URL."""
    sync_url = database_url.replace("+asyncpg", "", 1)
    parts = urlsplit(sync_url)
    if not parts.query:
        return sync_url

    params = parse_qsl(parts.query, keep_blank_values=True)
    has_sslmode = any(k == "sslmode" for k, _ in params)
    normalized_params = []
    for key, value in params:
        if key == "ssl":
            if not has_sslmode:
                ssl_value = "require" if value.lower() in ("require", "true") else value
                normalized_params.append(("sslmode", ssl_value))
                has_sslmode = True
        else:
            normalized_params.append((key, value))

    return urlunsplit((
        parts.scheme,
        parts.netloc,
        parts.path,
        urlencode(normalized_params),
        parts.fragment,
    ))


engine = create_async_engine(settings.DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        yield session


sync_engine = create_engine(_build_sync_database_url(settings.DATABASE_URL), pool_pre_ping=True)
SyncSessionLocal = sessionmaker(bind=sync_engine)

