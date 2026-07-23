from sqlalchemy import text
from db import SessionLocal

db = SessionLocal()
rows = db.execute(text("""
    SELECT u.name,
           COUNT(*) AS cnt,
           MAX(t.risk_score) AS max_score,
           SUM(t.risk_score) AS sum_score
    FROM tasks t
    JOIN users u ON u.user_id = t.primary_owner_user_id
    GROUP BY u.name
    ORDER BY sum_score DESC
""")).mappings().all()

print("=== リスクスコア分布 ===")
for r in rows:
    print(f"  {r['name']:8} 件数={r['cnt']}  最大={r['max_score']:2}  合計={r['sum_score']:3}")
db.close()