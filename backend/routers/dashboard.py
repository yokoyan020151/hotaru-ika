from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from db import get_db
from services.dashboard import build_coverage, build_members

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/coverage")
def get_coverage(db: Session = Depends(get_db)):
    return build_coverage(db)      # ステップ4で実装


@router.get("/members")
def get_members(db: Session = Depends(get_db)):
    return build_members(db)