# celery app setup — uses redis as broker and result backend

from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "medical_worker",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.workers.tasks"],
)

celery_app.conf.update(
    # Serialization
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",

    # Timezone
    timezone="UTC",
    enable_utc=True,

    # Reliability
    task_acks_late=True,           # don't ack until task is done
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,  # one task per worker at a time

    # Result expiry
    result_expires=3600,           # cleanup after 1hr

    # Retry policy
    task_max_retries=3,
    task_default_retry_delay=30,
)
