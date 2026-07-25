"use client";

import { useEffect } from "react";
import { theme } from "@/lib/theme";

export type ToastState = {
  message: string;
  variant: "success" | "error";
} | null;

type Props = {
  toast: ToastState;
  onDismiss: () => void;
};

// 承認完了・エラー時などに画面右下へ一時表示する軽量トースト。
// ライブラリを追加せず自前実装（3秒で自動的に消える）。
export default function Toast({ toast, onDismiss }: Props) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDismiss, 3000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isSuccess = toast.variant === "success";

  return (
    <div
      role="status"
      style={{
        position: "fixed",
        right: 24,
        bottom: 24,
        zIndex: 100,
        background: isSuccess ? theme.houseGreen : "#fff",
        color: isSuccess ? "#fff" : theme.red,
        border: isSuccess ? "none" : `1px solid ${theme.red}`,
        borderRadius: 12,
        padding: "12px 18px",
        fontSize: 13,
        fontWeight: 600,
        boxShadow: "0 4px 16px rgba(0,0,0,0.18)",
        display: "flex",
        alignItems: "center",
        gap: 8,
        maxWidth: 320,
      }}
    >
      <span>{isSuccess ? "✓" : "!"}</span>
      <span>{toast.message}</span>
    </div>
  );
}
