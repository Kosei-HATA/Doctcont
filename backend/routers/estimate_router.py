from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_

from database import get_db
from models import TreatmentEstimate
from schemas import EstimateResponse, EstimateCategoryResponse

router = APIRouter(prefix="/api/estimates", tags=["estimates"])


@router.get("/categories", response_model=list[EstimateCategoryResponse])
async def list_categories(
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TreatmentEstimate.category, func.count(TreatmentEstimate.id))
        .group_by(TreatmentEstimate.category)
        .order_by(TreatmentEstimate.category)
    )
    rows = result.all()
    return [EstimateCategoryResponse(category=r[0], count=r[1]) for r in rows]


@router.get("/search", response_model=list[EstimateResponse])
async def search_estimates(
    q: str = Query("", description="Search query"),
    category: str = Query("", description="Filter by category"),
    db: AsyncSession = Depends(get_db),
):
    query = select(TreatmentEstimate)
    conditions = []

    if q:
        conditions.append(
            or_(
                TreatmentEstimate.condition_name.contains(q),
                TreatmentEstimate.description.contains(q),
            )
        )
    if category:
        conditions.append(TreatmentEstimate.category == category)

    if conditions:
        query = query.where(*conditions)

    query = query.order_by(TreatmentEstimate.condition_name)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{estimate_id}", response_model=EstimateResponse)
async def get_estimate(
    estimate_id: str,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TreatmentEstimate).where(TreatmentEstimate.id == estimate_id)
    )
    est = result.scalar_one_or_none()
    if not est:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Estimate not found")
    return est
