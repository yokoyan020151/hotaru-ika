"""F-02 業務リスト API（WBS No.19）"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from db import get_db
from services.tasks import build_task_list

router = APIRouter(prefix="/api", tags=["tasks"])


@router.get("/tasks")
def get_tasks(db: Session = Depends(get_db)):
    return build_task_list(db)