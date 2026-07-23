from sqlalchemy import text
from db import SessionLocal

db = SessionLocal()
cols = ["required_skill", "estimated_monthly_hours", "impact_score",
        "handover_difficulty_score", "required_job_type", "required_min_rank"]

print("=== tasks の NULL 件数（全20件中）===")
for c in cols:
    n = db.execute(text(f"SELECT COUNT(*) FROM tasks WHERE {c} IS NULL")).scalar()
    print(f"  {c:28} NULL={n:2}件")
db.close()