"""対応B検証：各メンバーの available_capacity_hours（最新月＝当月）を確認する。
「当月」は jobcan_working_hours にある最新の year_month を採用（案1）。
"""
from sqlalchemy import text
from db import SessionLocal

db = SessionLocal()

# 当月＝データ上の最新 year_month
latest = db.execute(text(
    "SELECT MAX(year_month) AS ym FROM jobcan_working_hours"
)).scalar()
print(f"当月（最新 year_month）: {latest}\n")

rows = db.execute(text("""
    SELECT u.user_id,
           u.name,
           j.available_capacity_hours
    FROM users u
    LEFT JOIN jobcan_working_hours j
           ON j.user_id = u.user_id
          AND j.year_month = :ym
    ORDER BY j.available_capacity_hours
"""), {"ym": latest}).mappings().all()

print("=== メンバーごとの当月余力時間 ===")
for r in rows:
    hours = r["available_capacity_hours"]
    mark = "余力なし" if (hours is not None and hours < 0) else "        "
    disp = "データ無し" if hours is None else f"{hours:+.1f}h"
    print(f"{mark}  {r['name']:8} available_capacity_hours = {disp}")

# データ欠損チェック（LEFT JOIN で None が出た人がいないか）
missing = [r["name"] for r in rows if r["available_capacity_hours"] is None]
print(f"\n当月データが無いメンバー: {missing if missing else 'なし'}")
db.close()