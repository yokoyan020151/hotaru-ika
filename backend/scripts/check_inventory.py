from sqlalchemy import text
from db import SessionLocal

db = SessionLocal()

rows = db.execute(text("""
    SELECT u.name,
           COUNT(*) AS total,
           SUM(t.is_inventoried) AS done
    FROM tasks t
    JOIN users u ON u.user_id = t.primary_owner_user_id
    GROUP BY u.name
    ORDER BY done * 1.0 / COUNT(*)
""")).mappings().all()

print("=== 棚卸進捗 ===")
for r in rows:
    pct = round(r["done"] / r["total"] * 100)
    print(f"  {r['name']:8} {pct:3}%  ({r['done']}/{r['total']}件)")

db.close()