# moviething

A movie tracking and discovery app. Log what you've watched, get recommendations, and see what people you follow are into.

## Stack

**Backend** — FastAPI, PostgreSQL, Redis, Celery, SQLAlchemy (async), Alembic  
**Frontend** — React, Vite, Tailwind CSS, Framer Motion  
**External** — TMDB API

## Features

- Browse and search movies via TMDB
- Swipe-style movie discovery with keyboard controls
- Track watched movies, watchlist, and ratings
- Activity heatmap on public profiles
- Social feed — follow users, see their activity
- Collaborative filtering recommendations
- Public profiles at `/profile/:username`

## Setup

### Prerequisites
- Python 3.12+
- Node.js 18+
- PostgreSQL
- Redis

### Backend

```bash
cd moviething
python -m venv venv
venv\Scripts\activate        # Windows
source venv/bin/activate     # Mac/Linux

pip install -r requirements.txt

# Copy and fill in your env variables
cp .env.example .env

# Run migrations
alembic upgrade head

# Start server
uvicorn main:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Background Workers (optional, for recommendations)

```bash
celery -A app.tasks worker --loglevel=info
```

## Environment Variables

```
DATABASE_URL=postgresql+asyncpg://user:password@localhost/moviething
REDIS_URL=redis://localhost:6379
TMDB_API_KEY=your_tmdb_key
SECRET_KEY=your_jwt_secret
```

Get a free TMDB API key at [themoviedb.org](https://www.themoviedb.org/settings/api).

## API Docs

Available at `http://localhost:8000/docs` when the backend is running.