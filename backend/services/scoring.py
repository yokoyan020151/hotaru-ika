"""
リスクスコア / 勤務ステータス の共通ロジック（WBS No.10 の中身）

ここを純関数にしておくと、No.11 / No.12 / No.18（属人化スコアリング）から
同じ関数を呼べる。APIは薄く被せるだけにする。
"""

from __future__ import annotations

# ----------------------------------------------------------
# リスクスコア
# ----------------------------------------------------------
# schema.sql のコメント準拠：
#   リスクスコア = impact_score × handover_difficulty_score（1〜25）
#   band: 1-7=低 / 8-15=中 / 16-25=高

# フロント（lib/theme.ts の RiskLevel）は "low" | "mid" | "high"。
# "medium" ではないので注意。
RISK_LABELS = {"low": "良好", "mid": "注意", "high": "危険"}


def calc_risk_score(impact_score, handover_difficulty_score) -> float:
    """影響度 × 引き継ぎ難易度。どちらか欠けていたら 0 扱い。"""
    if impact_score is None or handover_difficulty_score is None:
        return 0.0
    return float(impact_score) * float(handover_difficulty_score)


def to_risk_level(risk_score) -> str:
    """スコア → "low" / "mid" / "high"

    DBの tasks.risk_level は「高リスク：最優先」等の日本語ラベルなので、
    フロントに返す値は必ずこの関数で作り直すこと。
    """
    if risk_score is None:
        return "low"
    score = float(risk_score)
    if score >= 16:
        return "high"
    if score >= 8:
        return "mid"
    return "low"


def to_risk_label(risk_level: str) -> str:
    """"mid" → "注意" 等。CoverageResponse.risk_label 用。"""
    return RISK_LABELS.get(risk_level, "良好")


def resolve_task_risk(row) -> tuple[float, str]:
    """tasks の1行から (risk_score, risk_level) を確定させる。

    risk_score 列が既に入っていればそれを使い、NULL なら計算し直す。
    row は sqlite3.Row / dict どちらでもOK。
    """
    score = row["risk_score"]
    if score is None:
        score = calc_risk_score(row["impact_score"], row["handover_difficulty_score"])
    return float(score), to_risk_level(score)


# ----------------------------------------------------------
# 勤務ステータス
# ----------------------------------------------------------
# MemberSummary.status は string 型なので、表示文言をそのまま返す契約。
# （api.ts のダミー: "育休予定 9月〜" / "時短勤務中" / "通常勤務"）
#
# ※ leave_type / leave_start_date は現行 schema.sql に存在しない列。
#    ALTER TABLE で追加していない場合、この関数には None が渡り、
#    「休職予定」系のステータスは出ない（時短 / 通常 / 休職中 のみ）。

SHORT_TIME_EMPLOYMENT_TYPES = {"時短", "時短勤務", "パート", "アルバイト"}


def build_status(
    employment_type: str | None,
    is_on_leave: int | None,
    leave_type: str | None = None,
    leave_start_date: str | None = None,
) -> str:
    """優先順位で先勝ち判定して表示文言を返す。"""
    # 1. 休職中
    if is_on_leave:
        return f"{leave_type}中" if leave_type else "休職中"

    # 2. 休職予定（開始月が分かれば「育休予定 9月〜」形式にする）
    if leave_start_date:
        label = leave_type or "休職"
        month = _extract_month(leave_start_date)
        return f"{label}予定 {month}月〜" if month else f"{label}予定"

    # 3. 時短勤務
    if employment_type in SHORT_TIME_EMPLOYMENT_TYPES:
        return "時短勤務中"

    # 4. 通常
    return "通常勤務"


NORMAL_STATUS = "通常勤務"


def is_flagged(status: str, risk_level: str) -> bool:
    """CoverageResponse.flagged_member_count に数える対象か。

    定義：高リスク、または通常勤務でない人（時短・休職中・休職予定）。

    この定義は api.ts のダミーデータから逆算したもの。
    ダミー4人（high/育休予定, mid/時短勤務中, low/通常, mid/通常）に対して
    flagged_member_count: 2 になるのはこの条件のみ。
    """
    return risk_level == "high" or status != NORMAL_STATUS


def _extract_month(date_str: str) -> int | None:
    """"2025-09-01" → 9。パースできなければ None。"""
    parts = str(date_str).split("-")
    if len(parts) >= 2 and parts[1].isdigit():
        return int(parts[1])
    return None

# ----------------------------------------------------------
# メンバー単位のリスク判定
# ----------------------------------------------------------
# 業務単体は 16/8 バンドだが、メンバーは担当業務の「合計」で見るため
# 別のバンドを使う。最大値で見ると、1件しか持たない人と5件抱える人が
# 同じ評価になってしまい、業務が集中している人を拾えないため。
MEMBER_RISK_HIGH = 30
MEMBER_RISK_MID = 15


def to_member_risk_level(total_risk_score) -> str:
    """担当業務のリスクスコア合計 → "low" / "mid" / "high" """
    score = float(total_risk_score or 0)
    if score >= MEMBER_RISK_HIGH:
        return "high"
    if score >= MEMBER_RISK_MID:
        return "mid"
    return "low"