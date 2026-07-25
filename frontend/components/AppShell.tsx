"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { resetDemoData } from "@/lib/tasks-api";
import { DashboardIcon, ChecklistIcon, RefreshIcon, LogoutIcon } from "@/components/Icon";

type Props = {
  children: React.ReactNode;
};

const NAV_ITEMS = [
  { href: "/dashboard", Icon: DashboardIcon, label: "ダッシュボード" },
  { href: "/tasks", Icon: ChecklistIcon, label: "業務リスト" },
];

export default function AppShell({ children }: Props) {
  const pathname = usePathname();
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  async function handleReset() {
    if (!confirm("デモデータを初期状態にリセットします。よろしいですか？")) return;
    setResetting(true);
    setResetMessage(null);
    try {
      await resetDemoData();
      setResetMessage("リセットしました");
      setTimeout(() => window.location.reload(), 600);
    } catch (err) {
      setResetMessage(err instanceof Error ? err.message : "リセットに失敗しました");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#f2f0eb" }}>
      <div
        style={{
          width: 76,
          background: "#1E3932",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "20px 0",
          gap: 24,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            color: "#fff",
            fontSize: 13,
            fontWeight: 600,
            writingMode: "vertical-rl",
            marginBottom: 8,
          }}
        >
          Takusu
        </div>
        {NAV_ITEMS.map(({ href, Icon, label }) => {
          const active = pathname?.startsWith(href);
          return (
            <Link key={href} href={href} title={label}>
              {active ? (
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    background: "#00754A",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={20} color="#fff" />
                </div>
              ) : (
                <Icon size={20} color="rgba(255,255,255,0.7)" />
              )}
            </Link>
          );
        })}

        <div style={{ flex: 1 }} />

        {/* リセットボタン：アイコン+文字ラベルで見つけやすくする */}
        <button
          onClick={handleReset}
          disabled={resetting}
          title="デモデータをリセット"
          style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.2)",
            borderRadius: 10,
            padding: "8px 6px",
            cursor: "pointer",
            opacity: resetting ? 0.5 : 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 4,
          }}
        >
          <RefreshIcon size={18} color="#fff" />
          <span style={{ fontSize: 9, color: "#fff" }}>リセット</span>
        </button>
        {resetMessage && (
          <div style={{ fontSize: 10, color: "#fff", textAlign: "center", padding: "0 6px" }}>
            {resetMessage}
          </div>
        )}

        <LogoutIcon size={20} color="rgba(255,255,255,0.7)" />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}
