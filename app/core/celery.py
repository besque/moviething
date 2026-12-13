from celery import Celery
from app.core.config import settings
from celery.schedules import crontab

celery_app = Celery(
    "moviething",
    broker=settings.REDIS_URL,
    backend = settings.REDIS_URL,
    include = ["app.tasks"]
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    enable_utc=True,
    timezone="UTC",
    task_ignore_result=True,
    task_soft_time_limit=120,
    task_time_limit=180,
)

celery_app.conf.beat_schedule = {
    "compute-taste-similarity-daily":{
        "task": "app.tasks.compute_taste_similarity",
        "schedule" : crontab(hour=0,minute=0),
    }
}