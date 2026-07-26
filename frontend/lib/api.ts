import type { RiskLevel } from "./theme";

// バックエンドAPIのベースURL（.env.local の NEXT_PUBLIC_API_BASE_URL を参照）
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export type CoverageResponse = {
  coverage_rate: number; // 0-100
  risk_level: RiskLevel;
  risk_label: string; // 例: "良好" / "注意" / "警戒"
  flagged_member_count: number;
  // 2026-07-27 追加（こーちゃん確認済みだが、実際のAPIには未反映であることが判明。
  // TypeScriptの型は実行時のデータ欠落を防げないため、backend実装が確認できるまでoptionalにする）
  team_remaining_hours?: number; // チーム総稼働余力（時間）= 全メンバーのremaining_hours合計
  short_time_member_count?: number; // 時短勤務者の人数
  short_time_member_names?: string[]; // 時短勤務者の名前リスト
  // 2026-07-27 追加：こーちゃんの「対応D」メモでフィールド名確定（backend未実装・実装待ち）。
  // 属人業務の総数（is_isolated=trueの業務件数。risk_levelは条件に含まないA案で確定）
  isolated_task_count?: number;
};

export type MemberSummary = {
  member_id: string;
  name: string;
  status: string; // 例: "育休予定 9月〜" / "時短勤務中" / "通常勤務"
  progress_rate: number; // 業務棚卸進捗 0-100
  risk_level: RiskLevel;
  // 2026-07-27 追加：こーちゃんの「対応D」メモでフィールド名確定（backend未実装・実装待ち）。
  // /api/dashboard/members に追加される予定。実装完了後にrequiredへ変更する。
  has_isolated_task?: boolean; // 属人業務を1件以上持っているか
  standard_hours?: number; // 標準稼働時間 = 所定 + 残業許容(FT40h/時短0h)
  actual_hours?: number; // 実労働時間（jobcan当月）
  remaining_hours?: number; // 稼働余力（standard - actual）
  utilization_rate?: number; // 稼働率% = actual / standard × 100（現在の稼働率。配置後ではない）
};

export type MembersResponse = {
  members: MemberSummary[];
};

// バックエンド未接続時に画面確認するためのダミーデータ（No.13の「ダミーデータで見た目を確認」に対応）
const DUMMY_COVERAGE: CoverageResponse = {
  coverage_rate: 72,
  risk_level: "mid",
  risk_label: "注意",
  flagged_member_count: 2,
  team_remaining_hours: 128,
  short_time_member_count: 1,
  short_time_member_names: ["佐藤 美咲"],
  isolated_task_count: 3,
};

const DUMMY_MEMBERS: MembersResponse = {
  members: [
    {
      member_id: "m1",
      name: "佐藤 未来",
      status: "育休予定 9月〜",
      progress_rate: 35,
      risk_level: "high",
      has_isolated_task: true,
      standard_hours: 160,
      actual_hours: 152,
      remaining_hours: 8,
      utilization_rate: 95,
    },
    {
      member_id: "m2",
      name: "鈴木 大輔",
      status: "時短勤務中",
      progress_rate: 80,
      risk_level: "mid",
      has_isolated_task: false,
      standard_hours: 120,
      actual_hours: 96,
      remaining_hours: 24,
      utilization_rate: 80,
    },
    {
      member_id: "m3",
      name: "高橋 綾",
      status: "通常勤務",
      progress_rate: 95,
      risk_level: "low",
      has_isolated_task: false,
      standard_hours: 160,
      actual_hours: 104,
      remaining_hours: 56,
      utilization_rate: 65,
    },
    {
      member_id: "m4",
      name: "山本 蓮",
      status: "通常勤務",
      progress_rate: 60,
      risk_level: "mid",
      has_isolated_task: true,
      standard_hours: 160,
      actual_hours: 168,
      remaining_hours: -8,
      utilization_rate: 105,
    },
  ],
};

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    // ダッシュボードは頻繁に変わるため毎回最新を取得
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`API request failed: ${path} (${res.status})`);
  }
  return res.json() as Promise<T>;
}

// GET /api/dashboard/coverage （No.11 カバー率集計API に対応）
export async function getCoverage(): Promise<{ data: CoverageResponse; isFallback: boolean }> {
  try {
    const data = await fetchJson<CoverageResponse>("/api/dashboard/coverage");
    return { data, isFallback: false };
  } catch (err) {
    console.warn("[Takusu] coverage API取得に失敗。ダミーデータで表示します。", err);
    return { data: DUMMY_COVERAGE, isFallback: true };
  }
}

// GET /api/dashboard/members （No.12 メンバー別リスク可視化API に対応）
export async function getMembers(): Promise<{ data: MembersResponse; isFallback: boolean }> {
  try {
    const data = await fetchJson<MembersResponse>("/api/dashboard/members");
    return { data, isFallback: false };
  } catch (err) {
    console.warn("[Takusu] members API取得に失敗。ダミーデータで表示します。", err);
    return { data: DUMMY_MEMBERS, isFallback: true };
  }
}
