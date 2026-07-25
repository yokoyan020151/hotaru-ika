from sqlalchemy import text
from db import SessionLocal

RANK_ORDER = {"担当": 1, "主任": 2, "課長": 3, "部長": 4}

db = SessionLocal()

users = db.execute(text("""
    SELECT user_id, name, job_rank, job_type, kaonavi_member_code, is_on_leave
    FROM users
""")).mappings().all()

tasks = db.execute(text("""
    SELECT task_id, task_name, primary_owner_user_id,
           required_job_type, required_min_rank, required_skill
    FROM tasks
""")).mappings().all()

# 誰がどのスキルを持っているか
skills = {}
for r in db.execute(text("SELECT kaonavi_member_code, skill_name FROM kaonavi_skills")).mappings():
    skills.setdefault(r["kaonavi_member_code"], set()).add(r["skill_name"])


def can_handle(user, task):
    if user["is_on_leave"]:
        return False
    if task["required_job_type"] and user["job_type"] != task["required_job_type"]:
        return False
    if task["required_min_rank"]:
        if RANK_ORDER.get(user["job_rank"], 0) < RANK_ORDER.get(task["required_min_rank"], 0):
            return False
    if task["required_skill"]:
        if task["required_skill"] not in skills.get(user["kaonavi_member_code"] or "", set()):
            return False
    return True


covered = 0
print("=== 業務ごとの代替可能人数 ===")
for t in tasks:
    backups = [u for u in users
               if can_handle(u, t) and u["user_id"] != t["primary_owner_user_id"]]
    if backups:
        covered += 1
    mark = "  " if backups else "⚠"
    names = "、".join(u["name"] for u in backups) or "なし"
    print(f"{mark} {t['task_name'][:20]:22} 代替={len(backups)}人  {names[:30]}")

print(f"\nカバー率: {covered}/{len(tasks)} = {round(covered / len(tasks) * 100)}%")
db.close()