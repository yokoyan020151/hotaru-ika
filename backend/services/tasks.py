"""F-02 業務リストの取得（WBS No.19）"""

from sqlalchemy import text

from .scoring import to_risk_level
from .dashboard import _can_handle


def build_task_list(db) -> list[dict]:
    """GET /api/tasks のレスポンスを組み立てる。

    frontend/lib/tasks-api.ts の TaskRow[] に対応。
    配列をそのまま返す（{"tasks": [...]} でラップしない）点に注意。
    """
    rows = db.execute(text("""
        SELECT t.task_id,
               t.task_name,
               t.task_category,
               t.primary_owner_user_id,
               u.name       AS primary_owner_name,
               u.department AS department,
               t.risk_score,
               t.required_skill,
               t.required_job_type,
               t.required_min_rank,                           
               t.estimated_monthly_hours
        FROM tasks t
        LEFT JOIN users u ON u.user_id = t.primary_owner_user_id
        ORDER BY t.risk_score DESC
    """)).mappings().all()

# is_isolated 判定用：全メンバーとスキル保有情報を一括ロード（dashboard.build_coverage と同じ）
    users = db.execute(text("""
        SELECT user_id, job_rank, job_type, kaonavi_member_code, is_on_leave
        FROM users
    """)).mappings().all()
    skills = {}
    for s in db.execute(text(
        "SELECT kaonavi_member_code, skill_name FROM kaonavi_skills"
    )).mappings():
        skills.setdefault(s["kaonavi_member_code"], set()).add(s["skill_name"])

    return [
        {
            "task_id": r["task_id"],
            "task_name": r["task_name"],
            "task_category": r["task_category"],
            "primary_owner_user_id": r["primary_owner_user_id"],
            "primary_owner_name": r["primary_owner_name"] or "未割当",
            "department": r["department"],
            "risk_score": r["risk_score"] or 0,
            # 業務単体の判定なので to_risk_level（16/8バンド）を使う。
            # メンバー用の to_member_risk_level とは別物なので注意。
            "risk_level": to_risk_level(r["risk_score"]),
            "required_skill": r["required_skill"],
            "estimated_monthly_hours": r["estimated_monthly_hours"],
            # 対応A：属人業務（主担当以外に代替できる人が0人）かどうか。
            # 判定は dashboard._can_handle をそのまま流用（ロジック統一）。
            "is_isolated": not any(
                _can_handle(u, r, skills)
                and u["user_id"] != r["primary_owner_user_id"]
                for u in users
            ),
        }
        for r in rows
    ]