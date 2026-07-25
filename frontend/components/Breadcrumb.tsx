"use client";

const STEPS = [
  { key: "dashboard", label: "ダッシュボード" },
  { key: "detail", label: "メンバー詳細" },
  { key: "diagnose", label: "AI診断・修正" },
  { key: "confirm", label: "承認確認" },
  { key: "complete", label: "完了" },
] as const;

export type BreadcrumbStep = (typeof STEPS)[number]["key"];

type Props = {
  current: BreadcrumbStep;
};

export default function Breadcrumb({ current }: Props) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
      {STEPS.map((step, i) => {
        const isCurrent = i === currentIndex;
        const isPast = i < currentIndex;
        return (
          <div key={step.key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                padding: "4px 10px",
                borderRadius: 50,
                background: isCurrent ? "#00754A" : isPast ? "#d4e9e2" : "transparent",
                color: isCurrent ? "#fff" : isPast ? "#04342c" : "rgba(0,0,0,0.4)",
              }}
            >
              {step.label}
            </div>
            {i < STEPS.length - 1 && (
              <span style={{ color: "rgba(0,0,0,0.3)", fontSize: 12 }}>›</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
