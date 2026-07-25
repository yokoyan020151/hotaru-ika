"""対応A検証：各業務の is_isolated（属人業務＝代替0人）を確認する。
本番と同じ判定にするため services.dashboard の _can_handle をそのまま流用する。
"""
from sqlalchemy import text
from db import SessionLocal
from services.dashboard import _can_handle

db = SessionLocal()

# _can_handle が参照する列を落とさないこと（job_rank / job_type / kaonavi_member_code / is_on_leave）
users = db.execute(text("""
    SELECT user_id, name, job_rank, job_type,
           kaonavi_member_code, is_on_leave
    FROM users
""")).mappings().all()

tasks = db.execute(text("""
    SELECT task_id, task_name, primary_owner_user_id,
           required_job_type, required_min_rank, required_skill
    FROM tasks
""")).mappings().all()

# 誰がどのスキルを持っているか
skills = {}
for r in db.execute(text(
    "SELECT kaonavi_member_code, skill_name FROM kaonavi_skills"
)).mappings():
    skills.setdefault(r["kaonavi_member_code"], set()).add(r["skill_name"])

print("=== 業務ごとの is_isolated 判定 ===")
isolated_count = 0
for t in tasks:
    backups = [u for u in users
               if _can_handle(u, t, skills)
               and u["user_id"] != t["primary_owner_user_id"]]
    is_isolated = len(backups) == 0
    if is_isolated:
        isolated_count += 1
    mark = "⚠isolated" if is_isolated else "         "
    names = "、".join(u["name"] for u in backups) or "なし"
    print(f"{mark}  {t['task_name'][:20]:22} 代替={len(backups)}人  is_isolated={is_isolated}  [{names[:30]}]")

print(f"\n属人業務（is_isolated=True）: {isolated_count}/{len(tasks)} 件")
db.close()