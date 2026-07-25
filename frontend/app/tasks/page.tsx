"use client";

import { useCallback, useEffect, useState } from "react";
import { getTasks, getMembers } from "@/lib/tasks-api";
import type { TaskRow, Member } from "@/lib/tasks-api";
import { theme } from "@/lib/theme";
import TaskListTable from "@/components/TaskListTable";
import Toast, { type ToastState } from "@/components/Toast";
import AppShell from "@/components/AppShell";
import styles from "@/styles/dashboard.module.css";

export default function TasksPage() {
  const [tasks, setTasks] = useState<TaskRow[] | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [isFallback, setIsFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [tasksRes, membersData] = await Promise.all([getTasks(), getMembers()]);
      setTasks(tasksRes.data);
      setIsFallback(tasksRes.isFallback);
      setMembers(membersData);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "メンバー一覧の取得に失敗しました。バックエンドが起動しているか確認してください。"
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

  async function handleApproved() {
    await load();
  }

  if (loading) {
    return (
      <AppShell>
        <div className={styles.page}>
          <div className={styles.loadingState}>読み込み中です…</div>
        </div>
      </AppShell>
    );
  }

  if (error || !tasks) {
    return (
      <AppShell>
        <div className={styles.page}>
          <div className={styles.errorState}>{error ?? "データを表示できませんでした。"}</div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className={styles.page}>
        <div className={styles.hero}>
          <div className={styles.heroTitle}>業務リスト</div>
          <div className={styles.heroSubtitle}>
            左の線がついた業務は対応の優先度が高く、AI診断が行えます
          </div>
        </div>

        {isFallback && (
          <div className={styles.fallbackNotice}>
            業務一覧APIに接続できないため、確認用のダミーデータを表示しています。
          </div>
        )}

        <div style={{ fontSize: 15, fontWeight: 600, color: theme.starbucksGreen, marginBottom: 12 }}>
          担当者別業務一覧
        </div>
        <TaskListTable
          tasks={tasks}
          members={members}
          onApproved={handleApproved}
          onToast={setToast}
        />

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    </AppShell>
  );
}
