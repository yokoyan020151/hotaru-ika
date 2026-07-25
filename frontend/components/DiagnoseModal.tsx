"use client";

import { useEffect, useMemo, useState } from "react";
import type { Member, Proposal, TaskRow } from "@/lib/tasks-api";
import { updateProposalItem, approveProposal } from "@/lib/tasks-api";
import { theme } from "@/lib/theme";

type Props = {
  proposal: Proposal;
  members: Member[];
  targetUserName: string;
  onClose: () => void;
  onApproved: () => void;
  // 業務ごとの想定月間工数を引けるように、tasks一覧を渡せるようにする（無くても動く。
  // その場合は時間の代わりに件数で負荷を表示する）
  tasks?: TaskRow[];
};

function memberName(members: Member[], userId: string): string {
  return members.find((m) => m.user_id === userId)?.name ?? userId;
}

export default function DiagnoseModal({
  proposal,
  members,
  targetUserName,
  onClose,
  onApproved,
  tasks,
}: Props) {
  const [items, setItems] = useState(proposal.items);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setItems(proposal.items);
  }, [proposal]);

  // task_id -> 想定月間工数 の早見表（tasksが渡されていれば使う）
  const hoursByTaskId = useMemo(() => {
    const map = new Map<string, number>();
    tasks?.forEach((t) => {
      if (t.estimated_monthly_hours != null) map.set(t.task_id, t.estimated_monthly_hours);
    });
    return map;
  }, [tasks]);

<<<<<<< HEAD
  // task_id -> 業務名 の早見表（無ければUUIDのままフォールバック表示）
  const taskNameById = useMemo(() => {
    const map = new Map<string, string>();
    tasks?.forEach((t) => map.set(t.task_id, t.task_name));
    return map;
  }, [tasks]);

=======
>>>>>>> origin/main
  // 2026-07-25 「担当者を変えると負荷が動く」表示：
  // items（引き継ぎ先の割り当て状況）が変わるたびに、担当者ごとの合計を再計算する。
  // hoursByTaskIdが引けない業務は「1件=1」として件数ベースにフォールバックする。
  const workloadByAssignee = useMemo(() => {
    const totals = new Map<string, { hours: number; count: number; hasHours: boolean }>();
    for (const item of items) {
      const hours = hoursByTaskId.get(item.task_id);
      const current = totals.get(item.assignee_user_id) ?? { hours: 0, count: 0, hasHours: false };
      totals.set(item.assignee_user_id, {
        hours: current.hours + (hours ?? 0),
        count: current.count + 1,
        hasHours: current.hasHours || hours != null,
      });
    }
    const rows = Array.from(totals.entries()).map(([userId, v]) => ({
      userId,
      name: memberName(members, userId),
      ...v,
    }));
    rows.sort((a, b) => (b.hasHours ? b.hours : b.count) - (a.hasHours ? a.hours : a.count));
    return rows;
  }, [items, hoursByTaskId, members]);

  const maxValue = Math.max(
    1,
    ...workloadByAssignee.map((r) => (r.hasHours ? r.hours : r.count))
  );

  async function handleAssigneeChange(itemId: string, newAssigneeId: string) {
    setSavingItemId(itemId);
    setError(null);
    try {
      await updateProposalItem(proposal.proposal_id, itemId, newAssigneeId);
      setItems((prev) =>
        prev.map((it) =>
          it.item_id === itemId
            ? { ...it, assignee_user_id: newAssigneeId, is_modified: true }
            : it
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "修正に失敗しました");
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleApprove() {
    setApproving(true);
    setError(null);
    try {
      await approveProposal(proposal.proposal_id);
      onApproved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "承認に失敗しました");
    } finally {
      setApproving(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: 12,
          padding: 24,
          width: 680,
          maxHeight: "85vh",
          overflowY: "auto",
          boxShadow: "0 4px 24px rgba(0,0,0,0.2)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ fontSize: 17, fontWeight: 600, color: theme.textPrimary }}>
          AI配置提案 / 修正
        </div>
        <div style={{ fontSize: 13, color: theme.textSecondary, marginTop: 2, marginBottom: 14 }}>
          {targetUserName}さん不在時のカバー案 — 担当者を変更できます
        </div>

        {proposal.ai_comment && (
          <div
            style={{
              background: theme.greenLight,
              border: `1px solid ${theme.greenLight}`,
              borderRadius: 12,
              padding: "12px 16px",
              fontSize: 13,
              color: "#04342c",
              marginBottom: 16,
            }}
          >
            <span style={{ fontWeight: 600 }}>AIのコメント：</span>
            {proposal.ai_comment}
          </div>
        )}

        <div style={{ border: `1px solid ${theme.border}`, borderRadius: 12, overflow: "hidden", marginBottom: 20 }}>
          {items.map((item, i) => (
            <div
              key={item.item_id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "12px 16px",
                borderBottom: i < items.length - 1 ? `1px solid ${theme.border}` : "none",
                background: item.needs_training ? "#faf2e4" : "transparent",
              }}
            >
              <div style={{ flex: 1.4, fontSize: 13, color: theme.textPrimary }}>
                {taskNameById.get(item.task_id) ?? item.task_id}
                {item.needs_training && (
                  <span
                    style={{
                      marginLeft: 8,
                      fontSize: 11,
                      fontWeight: 600,
                      color: "#b5843a",
                      border: "1px solid #b5843a",
                      borderRadius: 50,
                      padding: "1px 8px",
                    }}
                  >
                    属人
                  </span>
                )}
              </div>
              <select
                value={item.assignee_user_id}
                disabled={savingItemId === item.item_id}
                onChange={(e) => handleAssigneeChange(item.item_id, e.target.value)}
                style={{
                  flex: 1,
                  fontSize: 13,
                  padding: "6px 8px",
                  borderRadius: 6,
                  border: `1px solid ${theme.border}`,
                }}
              >
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <div style={{ flex: 1.6, fontSize: 12, color: theme.textSecondary }}>
                {item.reason ?? "—"}
              </div>
            </div>
          ))}
        </div>

        {/* 引き継ぎ先を変えるたびに再計算される負荷サマリー */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: theme.starbucksGreen, marginBottom: 8 }}>
            この配置案での負荷
          </div>
          <div style={{ fontSize: 11, color: theme.textSecondary, marginBottom: 10 }}>
            {workloadByAssignee.some((r) => r.hasHours)
              ? "この配置案に含まれる業務の想定月間工数の合計です（実際の残り余力は含みません）"
              : "この配置案で割り当てられている業務件数です（想定工数データがないため件数表示）"}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {workloadByAssignee.map((row) => {
              const value = row.hasHours ? row.hours : row.count;
              const widthPct = Math.min(100, (value / maxValue) * 100);
              return (
                <div key={row.userId} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 90, fontSize: 12, color: theme.textPrimary, flexShrink: 0 }}>
                    {row.name}
                  </div>
                  <div style={{ flex: 1, height: 8, borderRadius: 4, background: theme.border, overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${widthPct}%`,
                        height: "100%",
                        background: theme.greenAccent,
                        transition: "width 0.25s ease",
                      }}
                    />
                  </div>
                  <div style={{ width: 70, fontSize: 12, color: theme.textSecondary, textAlign: "right", flexShrink: 0 }}>
                    {row.hasHours ? `${row.hours}h / 月` : `${row.count}件`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {error && (
          <div style={{ color: theme.red, fontSize: 13, marginTop: 10 }}>{error}</div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
          <button
            onClick={onClose}
            style={{
              background: "transparent",
              color: theme.textPrimary,
              border: `1px solid rgba(0,0,0,0.3)`,
              borderRadius: 50,
              padding: "9px 18px",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            閉じる
          </button>
          <button
            onClick={handleApprove}
            disabled={approving}
            style={{
              background: theme.greenAccent,
              color: "#fff",
              border: `1px solid ${theme.greenAccent}`,
              borderRadius: 50,
              padding: "9px 18px",
              fontSize: 13,
              fontWeight: 600,
              opacity: approving ? 0.6 : 1,
            }}
          >
            {approving ? "承認中…" : "この配置案で承認する"}
          </button>
        </div>
      </div>
    </div>
  );
}
