// Takusu ダッシュボード配色トークン（House Green ベース）
export const theme = {
  canvas: "#f2f0eb",
  houseGreen: "#1E3932",
  greenAccent: "#00754A",
  starbucksGreen: "#006241",
  greenLight: "#d4e9e2",
  greenUplift: "#2b5148",
  white: "#ffffff",
  border: "#edebe9",
  textPrimary: "rgba(0, 0, 0, 0.87)",
  textSecondary: "rgba(0, 0, 0, 0.58)",
  textOnDark: "#ffffff",
  textOnDarkSoft: "rgba(255, 255, 255, 0.7)",
  // 2026-07-26 トーン抑制対応：赤黄をやめ、琥珀の濃淡＋ニュートラルグレーに統一
  amberStrong: "#b5843a",
  amberSoft: "#b5a06a",
  amberTint: "#faf2e4",
  neutralMuted: "rgba(0, 0, 0, 0.4)",
  // 互換用（過去コードから参照されている箇所向け。新規実装では使わない）
  red: "#b5843a",
  yellow: "#b5a06a",
} as const;

export type RiskLevel = "low" | "mid" | "high";

// リスクレベル -> 色のマッピング（棚卸進捗とは独立させ、ステータス表示専用に使う）
export function riskColor(level: RiskLevel): string {
  switch (level) {
    case "high":
      return theme.amberStrong;
    case "mid":
      return theme.amberSoft;
    case "low":
    default:
      return theme.neutralMuted;
  }
}

export function riskLabel(level: RiskLevel): string {
  switch (level) {
    case "high":
      return "要対応";
    case "mid":
      return "要確認";
    case "low":
    default:
      return "順調";
  }
}

// 棚卸進捗バー専用の色（リスク評価とは無関係。常にHouse Green系の中間色を使う）
export function progressColor(): string {
  return theme.greenAccent;
}

// 2026-07-27 追加：稼働率ゲージ用の色分け。100%を超えたら過負荷として琥珀（強）に切り替える。
// ダッシュボードのメンバー別稼働ゲージ、配置提案画面の負荷バー両方で共通利用する想定。
export function utilizationColor(rate: number): string {
  return rate > 100 ? theme.amberStrong : theme.greenAccent;
}
