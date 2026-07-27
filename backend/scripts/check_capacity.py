"""① 稼働余力の定義ズレ検証：
DB列 available_capacity_hours（対応B）と、
allocation.py 式（sched + extra − actual）を並べて差を見る。
"""
from sqlalchemy import text
from db import SessionLocal

FULLTIME_EXTRA_HOURS = 40
SHORT_TIME_TYPES = ("時短", "育短")

db = SessionLocal()

# 当月＝データ上の最新 year_month
latest_ym = db.execute(text(
    "SELECT MAX(`year_month`) AS ym FROM jobcan_working_hours"
)).scalar()
print(f"当月（最新 year_month）: {latest_ym}\n")

users = db.execute(text("""
    SELECT user_id, name, employment_type, jobcan_employee_code
    FROM users
""")).mappings().all()

print(f"{'名前':<10}{'雇用':<6}{'所定':>6}{'実労':>6}{'DB列':>8}{'alloc式':>9}{'差':>7}")
print("-" * 52)

sum_db = 0.0
sum_alloc = 0.0

for u in users:
    # 当月の勤怠（対応Bと同じく最新 year_month を採用）
    jc = db.execute(text("""
        SELECT scheduled_work_hours, actual_work_hours, available_capacity_hours
        FROM jobcan_working_hours
        WHERE jobcan_employee_code = :c AND `year_month` = :ym
    """), {"c": u["jobcan_employee_code"], "ym": latest_ym}).mappings().first()

    if not jc:
        print(f"{u['name']:<10}{u['employment_type']:<6}  （当月データなし）")
        continue

    sched = float(jc["scheduled_work_hours"])
    actual = float(jc["actual_work_hours"])
    db_val = jc["available_capacity_hours"]
    db_val = float(db_val) if db_val is not None else None

    extra = 0 if u["employment_type"] in SHORT_TIME_TYPES else FULLTIME_EXTRA_HOURS
    alloc_val = sched + extra - actual

    diff = (alloc_val - db_val) if db_val is not None else None

    db_disp = f"{db_val:+.1f}" if db_val is not None else "None"
    diff_disp = f"{diff:+.1f}" if diff is not None else "-"

    print(f"{u['name']:<10}{u['employment_type']:<6}{sched:>6.0f}{actual:>6.0f}{db_disp:>8}{alloc_val:>+9.1f}{diff_disp:>7}")

    if db_val is not None:
        sum_db += db_val
    sum_alloc += alloc_val

print("-" * 52)
print(f"\nチーム合計  DB列: {round(sum_db)} h   /   alloc式: {round(sum_alloc)} h")
print("→ 差が全員0なら定義は同じ。差があるなら①でどちらを正にするか要決定。")

db.close()