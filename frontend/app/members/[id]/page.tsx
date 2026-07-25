"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  getTasks,
  getMembers,
  diagnoseMember,
  isIsolatedOrHighRisk,
} from "@/lib/tasks-api";
import type { TaskRow, Member, Proposal } from "@/lib/tasks-api";
import { theme } from "@/lib/theme";
import DiagnoseModal from "@/components/DiagnoseModal";
import Toast, { type ToastState } from "@/components/Toast";
import styles from "@/styles/dashboard.module.css";

// 業務ごとの状態ラベル（TaskListTable.tsxと同じロジック。属人業務は常に「属人・要対応」を優先表示）
function statusLabel(task: TaskRow): { text: string; color: string } {
  if (task.is_isolated) return { text: "属人・要対応", color: "#b5843a" };
  if (task.risk_level === "high") return { text: "要対応", color: "#8a6d3b" };
  if (task.risk_level === "mid") return { text: "要確認", color: "#b5a06a" };
  return { text: "順調", color: "rgba(0,0,0,0.4)" };
}

export default function MemberDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: userId } = use(params);

  const [allTasks, setAllTasks] = useState<TaskRow[] | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [isFallback, setIsFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagnoseError, setDiagnoseError] = useState<string | null>(null);
  const [activeProposal, setActiveProposal] = useState<Proposal | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [tasksRes, membersData] = await Promise.all([getTasks(), getMembers()]);
      setAllTasks(tasksRes.data);
      setIsFallback(tasksRes.isFallback);
      setMembers(membersData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "データの取得に失敗しました"
      );
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      await load();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const memberTasks = useMemo(
    () => (allTasks ?? []).filter((t) => t.primary_owner_user_id === userId),
    [allTasks, userId]
  );

  const memberName =
    members.find((m) => m.user_id === userId)?.name ??
    memberTasks[0]?.primary_owner_name ??
    userId;

  // 属人業務件数は is_isolated===true のみをカウント（統計として厳密な「属人業務」の数）
  const isolatedCount = memberTasks.filter((t) => t.is_isolated).length;
  // カバー率は「属人業務でない業務の割合」の簡易近似値（正式なAPIができるまでの暫定計算）
  const coverageRate =
    memberTasks.length > 0
      ? Math.round(((memberTasks.length - isolatedCount) / memberTasks.length) * 100)
      : null;
  const hasFlaggedTask = memberTasks.some((t) => isIsolatedOrHighRisk(t));

  async function handleDiagnose() {
    setDiagnosing(true);
    setDiagnoseError(null);
    try {
      const proposal = await diagnoseMember(userId);
      setActiveProposal(proposal);
    } catch (err) {
      setDiagnoseError(
        err instanceof Error ? err.message : "AI診断の実行に失敗しました"
      );
    } finally {
      setDiagnosing(false);
    }
  }

  async function handleApproved() {
    setActiveProposal(null);
    setToast({ message: "配置プランを承認しました", variant: "success" });
    await load(); // 承認後に業務一覧を再取得
  }

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loadingState}>読み込み中です…</div>
      </div>
    );
  }

  if (error || !allTasks) {
    return (
      <div className={styles.page}>
        <div className={styles.errorState}>{error ?? "データを表示できませんでした。"}</div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Link
        href="/dashboard"
        style={{ fontSize: 13, color: theme.textSecondary, marginBottom: 14, display: "inline-block", textDecoration: "none" }}
      >
        ← ダッシュボードへ
      </Link>

      {isFallback && (
        <div className={styles.fallbackNotice}>
          業務一覧APIに接続できないため、確認用のダミーデータを表示しています。
        </div>
      )}

      <div
        className={styles.card}
        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: "50%",
              background: "#faf2e4",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              fontWeight: 600,
              color: "#8a6d3b",
            }}
          >
            {memberName.charAt(0)}
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ fontSize: 17, fontWeight: 600, color: theme.textPrimary }}>
                {memberName}
              </div>
              {hasFlaggedTask && (
                <div style={{ fontSize: 12, fontWeight: 600, color: "#8a6d3b" }}>要対応</div>
              )}
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 28, textAlign: "center" }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 600, color: theme.textPrimary }}>
              {memberTasks.length}件
            </div>
            <div style={{ fontSize: 12, color: theme.textSecondary }}>担当業務</div>
          </div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 600, color: "#8a6d3b" }}>
              {isolatedCount}件
            </div>
            <div style={{ fontSize: 12, color: theme.textSecondary }}>属人業務</div>
          </div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 600, color: theme.starbucksGreen }}>
              {coverageRate ?? "—"}%
            </div>
            <div style={{ fontSize: 12, color: theme.textSecondary }}>カバー率</div>
          </div>
        </div>
      </div>

      <div style={{ fontSize: 14, fontWeight: 600, color: theme.textPrimary, marginBottom: 10 }}>
        担当業務一覧
        <span style={{ fontWeight: 400, color: theme.textSecondary, fontSize: 12, marginLeft: 8 }}>
          左の線＝要対応業務（属人業務またはリスク高）
        </span>
      </div>

      <div
        style={{
          background: "#fff",
          borderRadius: 12,
          overflow: "hidden",
          boxShadow: "0 0 0.5px rgba(0,0,0,0.14), 0 1px 1px rgba(0,0,0,0.24)",
          marginBottom: 16,
        }}
      >
        {memberTasks.map((task, i) => {
          const flagged = isIsolatedOrHighRisk(task);
          const status = statusLabel(task);
          return (
            <div
              key={task.task_id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "14px 18px",
                borderLeft: `3px solid ${flagged ? "#b5843a" : "transparent"}`,
                borderBottom: i < memberTasks.length - 1 ? `1px solid ${theme.border}` : "none",
              }}
            >
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: theme.textPrimary }}>
                  {task.task_name}
                </div>
                {task.required_skill && (
                  <div style={{ fontSize: 12, color: theme.textSecondary }}>
                    必要スキル: {task.required_skill}
                  </div>
                )}
              </div>
              <div style={{ fontSize: 11, fontWeight: 600, color: status.color }}>
                {status.text}
              </div>
            </div>
          );
        })}

        {memberTasks.length === 0 && (
          <div style={{ padding: 24, textAlign: "center", fontSize: 13, color: theme.textSecondary }}>
            担当業務がありません
          </div>
        )}
      </div>

      {diagnoseError && (
        <div style={{ color: theme.red, fontSize: 13, marginBottom: 10 }}>{diagnoseError}</div>
      )}

      <div
        style={{
          background: "#faf6ee",
          borderRadius: 12,
          padding: "16px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#04342c" }}>
            AIに業務配置を診断させる
          </div>
          <div style={{ fontSize: 12, color: "#8a6d3b", marginTop: 2 }}>
            {memberName}さんが不在の場合の最適カバー案を自動生成します
          </div>
        </div>
        <button
          onClick={handleDiagnose}
          disabled={diagnosing || memberTasks.length === 0}
          style={{
            background: theme.greenAccent,
            color: "#fff",
            border: `1px solid ${theme.greenAccent}`,
            borderRadius: 50,
            padding: "9px 18px",
            fontSize: 13,
            fontWeight: 600,
            whiteSpace: "nowrap",
            opacity: diagnosing || memberTasks.length === 0 ? 0.6 : 1,
          }}
        >
          {diagnosing ? "診断中…" : "AI診断を開始 →"}
        </button>
      </div>

      {activeProposal && (
        <DiagnoseModal
          proposal={activeProposal}
          members={members}
          targetUserName={memberName}
          onClose={() => setActiveProposal(null)}
          onApproved={handleApproved}
          tasks={allTasks}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
