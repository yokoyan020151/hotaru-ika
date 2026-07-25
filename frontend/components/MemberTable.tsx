"use client";

<<<<<<< HEAD
import Link from "next/link";
=======
import { useState } from "react";
>>>>>>> origin/main
import { theme, riskColor, riskLabel } from "@/lib/theme";
import type { MemberSummary } from "@/lib/api";
import { getMembers, diagnoseMember } from "@/lib/tasks-api";
import type { Member as AssigneeMember, Proposal } from "@/lib/tasks-api";
import DiagnoseModal from "./DiagnoseModal";
import Toast, { type ToastState } from "./Toast";
import styles from "@/styles/dashboard.module.css";

type Props = {
  members: MemberSummary[]; // 固定順（並び替えなし）で渡すこと
  onApproved?: () => void; // 承認後に呼び出し元でダッシュボードを再取得したい場合に渡す
};

<<<<<<< HEAD
// 行をクリックすると個人詳細画面（/members/[id]）に遷移する。
// AI診断はそちらの画面に集約したので、ここにはボタンを置かない。
export default function MemberTable({ members }: Props) {
  return (
    <div className={styles.card}>
      <div className={styles.cardTitleGreen}>
        メンバー別状況
        <span style={{ fontWeight: 400, color: theme.textSecondary, fontSize: 12, marginLeft: 8 }}>
          クリックして詳細へ
        </span>
      </div>
=======
// 2026-07-25 こーちゃん申し送り②（No.29）対応：
// /dashboard のメンバー一覧からもAI診断に入れるようにする。
// /tasks 側（TaskListTable.tsx）と同じ DiagnoseModal をここでも呼び出す。
export default function MemberTable({ members, onApproved }: Props) {
  const [assignees, setAssignees] = useState<AssigneeMember[]>([]);
  const [diagnosingId, setDiagnosingId] = useState<string | null>(null);
  const [diagnoseError, setDiagnoseError] = useState<string | null>(null);
  const [activeProposal, setActiveProposal] = useState<{
    proposal: Proposal;
    targetUserName: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  async function handleDiagnose(member: MemberSummary) {
    setDiagnosingId(member.member_id);
    setDiagnoseError(null);
    try {
      // 引き継ぎ先ドロップダウン用のメンバー一覧は、初回クリック時にまとめて取得
      const assigneeList = assignees.length > 0 ? assignees : await getMembers();
      if (assignees.length === 0) setAssignees(assigneeList);

      // NOTE: member.member_id が backend の user_id と一致している前提。
      // GET /api/dashboard/members のレスポンス項目名が異なる場合はここを調整。
      const proposal = await diagnoseMember(member.member_id);
      setActiveProposal({ proposal, targetUserName: member.name });
    } catch (err) {
      setDiagnoseError(
        err instanceof Error ? err.message : "AI診断の実行に失敗しました"
      );
    } finally {
      setDiagnosingId(null);
    }
  }

  function handleApproved() {
    setActiveProposal(null);
    setToast({ message: "配置プランを承認しました", variant: "success" });
    onApproved?.();
  }

  return (
    <div className={styles.card}>
      <div className={styles.cardTitleGreen}>メンバー別状況</div>

      {diagnoseError && (
        <div style={{ color: theme.red, fontSize: 13, marginBottom: 10 }}>
          {diagnoseError}
        </div>
      )}

>>>>>>> origin/main
      <div>
        {members.map((m, i) => (
          <Link
            key={m.member_id}
            href={`/members/${m.member_id}`}
            className={styles.memberRow}
            style={{
              borderBottom: i < members.length - 1 ? `1px solid ${theme.border}` : "none",
              textDecoration: "none",
              color: "inherit",
              cursor: "pointer",
            }}
          >
            <div className={styles.avatar}>{m.name.charAt(0)}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: theme.textPrimary }}>
                {m.name}
              </div>
              <div style={{ fontSize: 12, color: theme.textSecondary }}>{m.status}</div>
            </div>
            <div style={{ width: 120, flexShrink: 0 }}>
              <div className={styles.progressTrack}>
                <div
                  className={styles.progressFill}
                  style={{ width: `${m.progress_rate}%`, background: riskColor(m.risk_level) }}
                />
              </div>
              <div style={{ fontSize: 11, color: theme.textSecondary, marginTop: 4 }}>
                棚卸進捗 {m.progress_rate}%
              </div>
            </div>
            <div
              title={riskLabel(m.risk_level)}
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: riskColor(m.risk_level),
                flexShrink: 0,
              }}
            />
<<<<<<< HEAD
            <div style={{ marginLeft: 8, color: theme.textSecondary, flexShrink: 0 }}>›</div>
          </Link>
=======
            <div style={{ marginLeft: 12, width: 76, flexShrink: 0, textAlign: "right" }}>
              {m.risk_level === "high" && (
                <button
                  onClick={() => handleDiagnose(m)}
                  disabled={diagnosingId === m.member_id}
                  style={{
                    background: theme.greenAccent,
                    color: "#fff",
                    border: `1px solid ${theme.greenAccent}`,
                    borderRadius: 50,
                    padding: "5px 10px",
                    fontSize: 11,
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    opacity: diagnosingId === m.member_id ? 0.6 : 1,
                  }}
                >
                  {diagnosingId === m.member_id ? "診断中…" : "AI診断"}
                </button>
              )}
            </div>
          </div>
>>>>>>> origin/main
        ))}
      </div>

      {activeProposal && (
        <DiagnoseModal
          proposal={activeProposal.proposal}
          members={assignees}
          targetUserName={activeProposal.targetUserName}
          onClose={() => setActiveProposal(null)}
          onApproved={handleApproved}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
