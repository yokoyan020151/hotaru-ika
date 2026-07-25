from sqlalchemy import text
from db import SessionLocal

db = SessionLocal()

# 1. 社員を取る
users = db.execute(text("""
    SELECT user_id, name, employment_type, job_rank, job_type,
           kaonavi_member_code, is_on_leave
    FROM users
""")).mappings().all()

print(f"=== users: {len(users)}人 ===")
for u in users:
    print(f"  {u['name']}  {u['job_rank']}/{u['job_type']}  {u['employment_type']}")

# 2. 業務を取る
tasks = db.execute(text("""
    SELECT task_id, task_name, primary_owner_user_id,
           impact_score, handover_difficulty_score, risk_score,
           required_skill, estimated_monthly_hours
    FROM tasks
""")).mappings().all()

print(f"\n=== tasks: {len(tasks)}件 ===")
for t in tasks[:5]:
    print(f"  {t['task_name']}  owner={t['primary_owner_user_id']}  risk={t['risk_score']}")

# 3. 突合チェック：全タスクのownerがusersに存在するか
user_ids = {u["user_id"] for u in users}
orphans = [t for t in tasks if t["primary_owner_user_id"] not in user_ids]
print(f"\n=== 突合 ===")
print(f"  紐づかないタスク: {len(orphans)}件")

# 4. 誰が何件持っているか
from collections import Counter
counts = Counter(t["primary_owner_user_id"] for t in tasks)
name_of = {u["user_id"]: u["name"] for u in users}
for uid, c in counts.most_common():
    print(f"  {name_of.get(uid, '?')}  {c}件")

# 5. メンバーごとの集計（これが /members の中身になる）
from services.scoring import build_status, to_member_risk_level, is_flagged

INVENTORY_COLUMNS = ("required_skill", "estimated_monthly_hours",
                     "impact_score", "handover_difficulty_score")

print("\n=== メンバー別サマリー ===")
for u in users:
    my_tasks = [t for t in tasks if t["primary_owner_user_id"] == u["user_id"]]

# リスクレベル：担当業務の合計スコアで見る
    total_score = sum((t["risk_score"] or 0) for t in my_tasks)
    risk_level = to_member_risk_level(total_score)

    # 棚卸進捗：必須項目が全部埋まっているタスクの割合
    if my_tasks:
        done = sum(1 for t in my_tasks
                   if all(t[c] is not None for c in INVENTORY_COLUMNS))
        progress_rate = round(done / len(my_tasks) * 100)
    else:
        progress_rate = 100

    status = build_status(u["employment_type"], u["is_on_leave"])
    flag = "★" if is_flagged(status, risk_level) else "  "

    print(f"{flag} {u['name']:8} {status:8} risk={risk_level:5} "
          f"進捗={progress_rate:3}%  ({len(my_tasks)}件)")

db.close()