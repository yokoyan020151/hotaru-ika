from sqlalchemy import text
from db import SessionLocal
from services.scoring import to_risk_level

db = SessionLocal()

rows = db.execute(text("""
    SELECT t.task_id,
           t.task_name,
           t.task_category,
           t.primary_owner_user_id,
           u.name       AS primary_owner_name,
           u.department AS department,
           t.impact_score,
           t.handover_difficulty_score,
           t.risk_score,
           t.required_skill,
           t.estimated_monthly_hours
    FROM tasks t
    LEFT JOIN users u ON u.user_id = t.primary_owner_user_id
    ORDER BY t.risk_score DESC
""")).mappings().all()

print(f"=== tasks: {len(rows)}件 ===")
for r in rows:
    level = to_risk_level(r["risk_score"])
    skill = r["required_skill"] or "-"
    print(f"  [{level:4}] {r['task_name'][:18]:20} "
          f"{r['primary_owner_name']:8} {r['department']:6} "
          f"score={r['risk_score']:2}  skill={skill[:12]}")

db.close()