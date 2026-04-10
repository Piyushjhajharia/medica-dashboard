# handles all auth and role checks so routes don't have to

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.security import decode_token
from app.db.session import get_db
from app.models.models import User, UserRole
from app.core.logging import get_logger

logger = get_logger(__name__)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    # decode token and return the logged in user
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    if not payload:
        logger.warning("Invalid token received")
        raise credentials_exception

    user_id: str = payload.get("sub")
    if not user_id:
        raise credentials_exception

    result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))
    user = result.scalar_one_or_none()

    if not user:
        logger.warning("Token valid but user not found or inactive", user_id=user_id)
        raise credentials_exception

    return user


async def require_admin(current_user: User = Depends(get_current_user)) -> User:
    # blocks anyone who isn't admin
    if current_user.role != UserRole.ADMIN:
        logger.warning(
            "Unauthorized admin access attempt",
            user_id=str(current_user.id),
            role=current_user.role,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return current_user


async def require_doctor(current_user: User = Depends(get_current_user)) -> User:
    # doctors and admins both allowed
    if current_user.role not in (UserRole.ADMIN, UserRole.DOCTOR):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctor or Admin access required",
        )
    return current_user


async def require_doctor_only(current_user: User = Depends(get_current_user)) -> User:
    # only actual doctors can create patients, not admin
    if current_user.role != UserRole.DOCTOR:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only doctors can create patient records"
        )
    return current_user


def check_patient_access(patient, current_user: User):
    # admin can see any patient, doctor only sees their own
    if current_user.role == UserRole.ADMIN:
        return True
    if str(patient.doctor_id) == str(current_user.id):
        return True

    logger.warning(
        "Doctor attempted to access unassigned patient",
        user_id=str(current_user.id),
        patient_id=str(patient.id),
    )
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have access to this patient",
    )