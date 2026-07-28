"""F-01 ダッシュボードの集計（WBS No.12）"""

from sqlalchemy import text

from .scoring import build_status, is_flagged, to_member_risk_level, to_risk_label


def build_members(db) -> dict:
    users = db.execute(text("""
        SELECT user_id, name, employment_type, jobcan_employee_code, is_on_leave
        FROM users
    """)).mappings().all()

    tasks = db.execute(text("""
        SELECT task_id, primary_owner_user_id, risk_score, is_inventoried
        FROM tasks
    """)).mappings().all()

    FULLTIME_EXTRA_HOURS = 40
    SHORT_TIME_TYPES = ("時短", "育短")
    latest_ym = db.execute(text(
        "SELECT MAX(`year_month`) AS ym FROM jobcan_working_hours"
    )).scalar()

    isolated_ids = isolated_task_ids(db)

    members = []
    for u in users:
        my_tasks = [t for t in tasks if t["primary_owner_user_id"] == u["user_id"]]
        has_isolated = any(t["task_id"] in isolated_ids for t in my_tasks)

        total_score = sum((t["risk_score"] or 0) for t in my_tasks)
        risk_level = to_member_risk_level(total_score)

        if my_tasks:
            done = sum(1 for t in my_tasks if t["is_inventoried"])
            progress_rate = round(done / len(my_tasks) * 100)
        else:
            progress_rate = 100

        status = build_status(u["employment_type"], u["is_on_leave"])

        # --- 依頼3：稼働ゲージ（①と同じ余力定義、メンバー単位）---
        jc = db.execute(text("""
            SELECT scheduled_work_hours, actual_work_hours
            FROM jobcan_working_hours
            WHERE jobcan_employee_code = :c AND `year_month` = :ym
        """), {"c": u["jobcan_employee_code"], "ym": latest_ym}).mappings().first()
        if jc:
            extra = 0 if u["employment_type"] in SHORT_TIME_TYPES else FULLTIME_EXTRA_HOURS
            standard = float(jc["scheduled_work_hours"]) + extra
            actual = float(jc["actual_work_hours"])
            remaining = standard - actual
            utilization = round(actual / standard * 100) if standard else 0
        else:
            standard = actual = remaining = 0.0
            utilization = 0

        members.append({
            "member_id": u["user_id"],
            "name": u["name"],
            "status": status,
            "progress_rate": progress_rate,
            "risk_level": risk_level,
            "has_isolated_task": has_isolated,      # ← 追加（依頼2）
            "standard_hours": round(standard, 1),
            "actual_hours": round(actual, 1),
            "remaining_hours": round(remaining, 1),
            "utilization_rate": utilization,
        })

    # 危ない順に並べる（フロントでソートしなくて済むように）
    order = {"high": 0, "mid": 1, "low": 2}
    members.sort(key=lambda m: (order[m["risk_level"]], m["progress_rate"]))

    return {"members": members}

RANK_ORDER = {"担当": 1, "主任": 2, "課長": 3, "部長": 4}
MIN_BACKUP_COUNT = 1   # 何人代替がいれば「カバー済み」とするか

#API化の際に追記
def build_coverage(db) -> dict:
    users = db.execute(text("""
        SELECT user_id, name, job_rank, job_type, employment_type,
               kaonavi_member_code, jobcan_employee_code, is_on_leave
        FROM users
    """)).mappings().all()

    tasks = db.execute(text("""
        SELECT task_id, primary_owner_user_id,
               required_job_type, required_min_rank, required_skill
        FROM tasks
    """)).mappings().all()

    skills = {}
    for r in db.execute(text(
        "SELECT kaonavi_member_code, skill_name FROM kaonavi_skills"
    )).mappings():
        skills.setdefault(r["kaonavi_member_code"], set()).add(r["skill_name"])

    covered = 0
    for t in tasks:
        backups = [u for u in users
                   if _can_handle(u, t, skills)
                   and u["user_id"] != t["primary_owner_user_id"]]
        if len(backups) >= MIN_BACKUP_COUNT:
            covered += 1

    isolated_count = len(isolated_task_ids(db))

    coverage_rate = round(covered / len(tasks) * 100) if tasks else 0

    # --- ① チーム総稼働余力 & 時短勤務者（allocation.py と同じ定義）---
    FULLTIME_EXTRA_HOURS = 40
    SHORT_TIME_TYPES = ("時短", "育短")

    latest_ym = db.execute(text(
        "SELECT MAX(`year_month`) AS ym FROM jobcan_working_hours"
    )).scalar()

    team_remaining = 0.0
    short_time_names = []
    for u in users:
        jc = db.execute(text("""
            SELECT scheduled_work_hours, actual_work_hours
            FROM jobcan_working_hours
            WHERE jobcan_employee_code = :c AND `year_month` = :ym
        """), {"c": u["jobcan_employee_code"], "ym": latest_ym}).mappings().first()
        if not jc:
            continue
        extra = 0 if u["employment_type"] in SHORT_TIME_TYPES else FULLTIME_EXTRA_HOURS
        standard = float(jc["scheduled_work_hours"]) + extra
        actual = float(jc["actual_work_hours"])
        team_remaining += standard - actual
        if u["employment_type"] in SHORT_TIME_TYPES:
            short_time_names.append(u["name"])

    # カバー率が高いほど安全なので、リスクレベルは反転させる
    if coverage_rate >= 80:
        risk_level = "low"
    elif coverage_rate >= 50:
        risk_level = "mid"
    else:
        risk_level = "high"

    members = build_members(db)["members"]
    flagged = sum(1 for m in members
                  if is_flagged(m["status"], m["risk_level"]))

    return {
        "coverage_rate": coverage_rate,
        "risk_level": risk_level,
        "risk_label": to_risk_label(risk_level),
        "flagged_member_count": flagged,
        "team_remaining_hours": round(team_remaining),
        "short_time_member_count": len(short_time_names),
        "short_time_member_names": short_time_names,
        "isolated_task_count": isolated_count,
    }


def _can_handle(user, task, skills) -> bool:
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

def isolated_task_ids(db) -> set:
    """代替できる人が0人の業務（属人業務）の task_id 集合を返す。
    is_isolated / isolated_task_count / has_isolated_task の共通判定。
    """
    users = db.execute(text("""
        SELECT user_id, job_rank, job_type, kaonavi_member_code, is_on_leave
        FROM users
    """)).mappings().all()
    tasks = db.execute(text("""
        SELECT task_id, primary_owner_user_id,
               required_job_type, required_min_rank, required_skill
        FROM tasks
    """)).mappings().all()
    skills = {}
    for r in db.execute(text(
        "SELECT kaonavi_member_code, skill_name FROM kaonavi_skills"
    )).mappings():
        skills.setdefault(r["kaonavi_member_code"], set()).add(r["skill_name"])

    isolated = set()
    for t in tasks:
        backups = [u for u in users
                   if _can_handle(u, t, skills)
                   and u["user_id"] != t["primary_owner_user_id"]]
        if len(backups) == 0:
            isolated.add(t["task_id"])
    return isolated