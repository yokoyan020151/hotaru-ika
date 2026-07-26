import { theme, type RiskLevel } from "./theme";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

// ============================================================
// 業務一覧（GET /api/tasks：No.19完成済み、こーちゃん 2026-07-25申し送り）
// ============================================================
export type TaskRow = {
  task_id: string;
  task_name: string;
  task_category: string | null;
  primary_owner_user_id: string;
  primary_owner_name: string;
  department: string | null;
  risk_score: number; // impact_score × handover_difficulty_score（1〜25）
  risk_level: RiskLevel; // "high" | "mid" | "low"
  required_skill: string | null;
  estimated_monthly_hours: number | null;
  // 2026-07-25 こーちゃん申し送り①対応：
  // 「代われる人が0人＝属人業務」かどうかのフラグ。カバー率計算の代替可能人数を流用して算出。
  // risk_level（影響度×引き継ぎ難易度）だけでは拾えない「代替0人」業務を拾うために追加。
  is_isolated: boolean;
};

// 表示用のダミーデータ（GET /api/tasks が使えない場合のフォールバック用）
// 議事録作成のように risk_level は mid/low でも is_isolated=true のケースを含めている
const DUMMY_TASKS: TaskRow[] = [
  {
    task_id: "t1",
    task_name: "月次営業レポート作成",
    task_category: "レポーティング",
    primary_owner_user_id: "u1",
    primary_owner_name: "田中 花子",
    department: "営業部",
    risk_score: 20,
    risk_level: "high",
    required_skill: "Excel集計・レポーティング",
    estimated_monthly_hours: 8,
    is_isolated: true,
  },
  {
    task_id: "t2",
    task_name: "取引先A 交渉・窓口対応",
    task_category: "対外折衝",
    primary_owner_user_id: "u1",
    primary_owner_name: "田中 花子",
    department: "営業部",
    risk_score: 22,
    risk_level: "high",
    required_skill: "顧客折衝",
    estimated_monthly_hours: 12,
    is_isolated: false, // リスクは高いが代替要員はいる想定（例：取締役会運営タイプ）
  },
  {
    task_id: "t3",
    task_name: "役員会議の議事録作成",
    task_category: "秘書業務",
    primary_owner_user_id: "u1",
    primary_owner_name: "田中 花子",
    department: "営業部",
    risk_score: 10, // risk_levelだけならmid
    risk_level: "mid",
    required_skill: "議事録作成スキル",
    estimated_monthly_hours: 4,
    is_isolated: true, // 代替0人のため、is_isolatedでhighlight対象になる
  },
  {
    task_id: "t4",
    task_name: "チーム定例ファシリ",
    task_category: "会議運営",
    primary_owner_user_id: "u2",
    primary_owner_name: "佐藤 健",
    department: "営業部",
    risk_score: 4,
    risk_level: "low",
    required_skill: null,
    estimated_monthly_hours: 3,
    is_isolated: false,
  },
  {
    task_id: "t5",
    task_name: "経費精算・管理",
    task_category: "経理",
    primary_owner_user_id: "u4",
    primary_owner_name: "中村 大輔",
    department: "SE部",
    risk_score: 3,
    risk_level: "low",
    required_skill: "会計ツール操作",
    estimated_monthly_hours: 2,
    is_isolated: false,
  },
];

export async function getTasks(): Promise<{ data: TaskRow[]; isFallback: boolean }> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/tasks`, { cache: "no-store" });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data = (await res.json()) as TaskRow[];
    return { data, isFallback: false };
  } catch (err) {
    console.warn("[Takusu] /api/tasks の取得に失敗。ダミーデータで表示します。", err);
    return { data: DUMMY_TASKS, isFallback: true };
  }
}

// 2026-07-25 こーちゃん申し送り①対応：
// 赤背景／AI診断ボタンの対象判定を「risk_level=="high" OR is_isolated==true」のORにする
export function isIsolatedOrHighRisk(task: Pick<TaskRow, "risk_level" | "is_isolated">): boolean {
  return task.risk_level === "high" || task.is_isolated === true;
}

// ============================================================
// メンバー一覧（実在API： GET /api/members）
// ============================================================
export type Member = {
  user_id: string;
  name: string;
};

export async function getMembers(): Promise<Member[]> {
  const res = await fetch(`${API_BASE_URL}/api/members`, { cache: "no-store" });
  if (!res.ok) throw new Error(`メンバー一覧の取得に失敗しました (${res.status})`);
  return res.json();
}

// ============================================================
// AI配置提案（実在API： POST /api/members/{user_id}/diagnose）
// ============================================================
export type ProposalItem = {
  item_id: string;
  proposal_id: string;
  task_id: string;
  assignee_user_id: string;
  reason: string | null;
  is_modified: boolean;
  needs_training: boolean;
  involvement_score_snapshot: number | null;
  capacity_snapshot: number | null;
};

// 2026-07-27 こーちゃん確認済み：POST /diagnose のレスポンスに追加された、
// メンバー別の配置後稼働状況。utilization_rate = (実労働 + 今回の割当) / 標準稼働 × 100
export type LoadSummaryItem = {
  user_id: string;
  utilization_rate: number; // 配置後の稼働率(%)。例: 98
  over_capacity: boolean; // utilization_rate > 100
  // TODO: こーちゃんに確認中。担当者を選び直すたびにフロントで稼働率を再計算するには、
  // 「標準稼働時間」と「今回の診断による割当を含まないベースの実労働時間」が必要。
  // 未確定のためoptionalにしており、値が無い場合は初期のutilization_rateを据え置き表示する。
  standard_hours?: number;
  base_actual_hours?: number;
};

export type Proposal = {
  proposal_id: string;
  target_user_id: string;
  status: "draft" | "approved";
  ai_comment: string | null;
  ai_model: string | null;
  created_at: string | null;
  approved_at: string | null;
  items: ProposalItem[];
  load_summary: LoadSummaryItem[];
};

export async function diagnoseMember(userId: string): Promise<Proposal> {
  const res = await fetch(`${API_BASE_URL}/api/members/${userId}/diagnose`, {
    method: "POST",
  });
  if (!res.ok) {
    // こーちゃん申し送り①：存在しないuser_idだと現状500になる（改善予定・受注班対応中）
    throw new Error(
      res.status === 500
        ? "AI診断に失敗しました（対象ユーザーが見つからない可能性があります）"
        : `AI診断に失敗しました (${res.status})`
    );
  }
  return res.json();
}

export async function updateProposalItem(
  proposalId: string,
  itemId: string,
  assigneeUserId: string
): Promise<void> {
  const res = await fetch(
    `${API_BASE_URL}/api/proposals/${proposalId}/items/${itemId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignee_user_id: assigneeUserId }),
    }
  );
  if (!res.ok) throw new Error(`引き継ぎ先の修正に失敗しました (${res.status})`);
}

export async function approveProposal(proposalId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/proposals/${proposalId}/approve`, {
    method: "POST",
  });
  if (!res.ok) throw new Error(`承認に失敗しました (${res.status})`);
}

export function normalizeRiskLevel(raw: string): RiskLevel {
  if (raw === "high" || raw === "高" || raw === "高リスク") return "high";
  if (raw === "mid" || raw === "中" || raw === "中リスク") return "mid";
  return "low";
}

// デモ用：seed.pyを再実行してデータを初期状態に戻す（バックエンド既存API POST /api/dev/reset）
export async function resetDemoData(): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/dev/reset`, { method: "POST" });
  if (!res.ok) throw new Error(`リセットに失敗しました (${res.status})`);
}

export { theme };
