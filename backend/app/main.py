# fastapi app entry point - startup, middleware, routes

import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import settings
from app.core.logging import setup_logging, get_logger
from app.db.session import create_tables
from app.models import models  # noqa - ensures models are registered


logger = get_logger(__name__)


@asynccontextmanager

async def lifespan(app: FastAPI):
    setup_logging()
    logger.info("Starting Medical Dashboard API", environment=settings.ENVIRONMENT)
    await create_tables()
    await create_default_admin()
    logger.info("Database tables verified/created")
    yield
    logger.info("Shutting down Medical Dashboard API")


async def create_default_admin():
    from app.db.session import AsyncSessionLocal
    from app.models.models import User, UserRole
    from app.core.security import get_password_hash
    from sqlalchemy import select
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.email == "admin@hospital.com"))
        if not result.scalar_one_or_none():
            admin = User(
                email="admin@hospital.com",
                full_name="Admin",
                hashed_password=get_password_hash("Admin@1234"),
                role=UserRole.ADMIN,
                is_active=True,
            )
            db.add(admin)
            await db.commit()
            logger.info("Default admin user created")


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Doctor Dashboard System — HTIC IIT Madras Technical Assignment",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

#   CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://frontend"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


#   Request Logging 
@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    duration_ms = round((time.time() - start_time) * 1000, 2)

    logger.info(
        "API request",
        method=request.method,
        path=request.url.path,
        status_code=response.status_code,
        duration_ms=duration_ms,
        client_ip=request.client.host if request.client else "unknown",
    )
    return response


#   Catch-all error Handler 
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(
        "Unhandled exception",
        path=request.url.path,
        method=request.method,
        error=str(exc),
        error_type=type(exc).__name__,
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please try again later."},
    )


# Registered Routes
app.include_router(api_router)


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok", "environment": settings.ENVIRONMENT}
