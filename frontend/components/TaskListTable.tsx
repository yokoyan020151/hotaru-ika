"use client";

import { useMemo, useState } from "react";
import type { TaskRow, Member, Proposal } from "@/lib/tasks-api";
import { diagnoseMember, isIsolatedOrHighRisk } from "@/lib/tasks-api";
import { theme } from "@/lib/theme";
import DiagnoseModal from "./DiagnoseModal";
import type { ToastState } from "./Toast";

type Props = {
  tasks: TaskRow[];
  members: Member[];
  onApproved: () => void; // 承認後に呼び出し元へ「一覧を再取得して」と伝えるコールバック
  onToast: (toast: ToastState) => void;
};

// 2026-07-25 こーちゃん申し送り①：表示ラベルの決定ロジック
// is_isolated=true のときは risk_level に関わらず「属人・要対応」を優先表示する
// （代替0人は、リスクスコア上の見た目のリスクレベルによらず常に緊急扱いにするため）
function statusLabel(task: TaskRow): { text: string; color: string } {
  if (task.is_isolated) {
    return { text: "属人・要対応", color: "#b5843a" };
  }
  if (task.risk_level === "high") return { text: "リスク高", color: "#8a6d3b" };
  if (task.risk_level === "mid") return { text: "要確認", color: "#b5a06a" };
  return { text: "順調", color: "rgba(0,0,0,0.4)" };
}

export default function TaskListTable({ tasks, members, onApproved, onToast }: Props) {
  const [ownerFilter, setOwnerFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [diagnosingUserId, setDiagnosingUserId] = useState<string | null>(null);
  const [diagnoseError, setDiagnoseError] = useState<string | null>(null);
  const [activeProposal, setActiveProposal] = useState<{
    proposal: Proposal;
    targetUserName: string;
  } | null>(null);

  const departments = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.department).filter(Boolean))) as string[],
    [tasks]
  );

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const ownerMatch =
        ownerFilter === "" || t.primary_owner_name.includes(ownerFilter);
      const deptMatch = departmentFilter === "" || t.department === departmentFilter;
      return ownerMatch && deptMatch;
    });
  }, [tasks, ownerFilter, departmentFilter]);

  async function handleDiagnose(task: TaskRow) {
    setDiagnosingUserId(task.primary_owner_user_id);
    setDiagnoseError(null);
    try {
      const proposal = await diagnoseMember(task.primary_owner_user_id);
      setActiveProposal({ proposal, targetUserName: task.primary_owner_name });
    } catch (err) {
      setDiagnoseError(
        err instanceof Error ? err.message : "AI診断の実行に失敗しました"
      );
    } finally {
      setDiagnosingUserId(null);
    }
  }

  function handleApproved() {
    setActiveProposal(null);
    onToast({ message: "配置プランを承認しました", variant: "success" });
    onApproved(); // 呼び出し元（app/tasks/page.tsx）で一覧を再取得してもらう
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <input
          type="text"
          placeholder="担当者名で絞り込み"
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value)}
          style={{
            padding: "8px 12px",
            fontSize: 13,
            borderRadius: 8,
            border: `1px solid ${theme.border}`,
            width: 200,
          }}
        />
        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          style={{
            padding: "8px 12px",
            fontSize: 13,
            borderRadius: 8,
            border: `1px solid ${theme.border}`,
          }}
        >
          <option value="">全部署</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {diagnoseError && (
        <div style={{ color: theme.red, fontSize: 13, marginBottom: 10 }}>
          {diagnoseError}
        </div>
      )}

      <div
        style={{
          background: "#fff",
          borderRadius: 12,
          overflow: "hidden",
          boxShadow: "0 0 0.5px rgba(0,0,0,0.14), 0 1px 1px rgba(0,0,0,0.24)",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 1.2fr 1fr 0.9fr 0.8fr",
            padding: "10px 18px",
            fontSize: 12,
            color: theme.textSecondary,
            borderBottom: `1px solid ${theme.border}`,
          }}
        >
          <div>業務名</div>
          <div>担当者</div>
          <div>部署</div>
          <div>状態</div>
          <div></div>
        </div>

        {filteredTasks.map((task, i) => {
          const flagged = isIsolatedOrHighRisk(task);
          const status = statusLabel(task);
          return (
            <div
              key={task.task_id}
              title={
                task.is_isolated
                  ? `代われる人が0人の属人業務です（リスクスコア ${task.risk_score}）`
                  : `リスクスコア ${task.risk_score} = 影響度 × 引き継ぎ難易度`
              }
              style={{
                display: "grid",
                gridTemplateColumns: "2fr 1.2fr 1fr 0.9fr 0.8fr",
                alignItems: "center",
                padding: "12px 18px",
                borderLeft: `3px solid ${flagged ? "#b5843a" : "transparent"}`,
                borderBottom:
                  i < filteredTasks.length - 1 ? `1px solid ${theme.border}` : "none",
              }}
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: theme.textPrimary }}>
                  {task.task_name}
                </div>
                {task.required_skill && (
                  <div style={{ fontSize: 11, color: theme.textSecondary }}>
                    必要スキル: {task.required_skill}
                  </div>
                )}
              </div>
              <div style={{ fontSize: 13, color: theme.textPrimary }}>
                {task.primary_owner_name}
              </div>
              <div style={{ fontSize: 13, color: theme.textSecondary }}>
                {task.department ?? "—"}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: status.color }}>
                {status.text}
              </div>
              <div>
                {flagged && (
                  <button
                    onClick={() => handleDiagnose(task)}
                    disabled={diagnosingUserId === task.primary_owner_user_id}
                    style={{
                      background: theme.greenAccent,
                      color: "#fff",
                      border: `1px solid ${theme.greenAccent}`,
                      borderRadius: 50,
                      padding: "6px 12px",
                      fontSize: 12,
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      opacity: diagnosingUserId === task.primary_owner_user_id ? 0.6 : 1,
                    }}
                  >
                    {diagnosingUserId === task.primary_owner_user_id ? "診断中…" : "AI診断"}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {filteredTasks.length === 0 && (
          <div style={{ padding: 24, textAlign: "center", fontSize: 13, color: theme.textSecondary }}>
            条件に一致する業務がありません
          </div>
        )}
      </div>

      {activeProposal && (
        <DiagnoseModal
          proposal={activeProposal.proposal}
          members={members}
          targetUserName={activeProposal.targetUserName}
          onClose={() => setActiveProposal(null)}
          onApproved={handleApproved}
          tasks={tasks}
        />
      )}
    </div>
  );
}
