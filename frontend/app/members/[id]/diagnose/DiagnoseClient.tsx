"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  getTasks,
  getMembers,
  diagnoseMember,
  updateProposalItem,
  approveProposal,
} from "@/lib/tasks-api";
import type { TaskRow, Member, Proposal } from "@/lib/tasks-api";
import { theme, utilizationColor } from "@/lib/theme";
import AppShell from "@/components/AppShell";
import Breadcrumb from "@/components/Breadcrumb";
import { CheckCircleIcon, MailIcon, InfoIcon, ArrowRightIcon } from "@/components/Icon";
import styles from "@/styles/dashboard.module.css";

type EditableItem = Proposal["items"][number] & {
  original_assignee_user_id: string;
  original_reason: string | null;
};

function memberName(members: Member[], userId: string): string {
  return members.find((m) => m.user_id === userId)?.name ?? userId;
}

type WizardStep = "diagnose" | "confirm" | "complete";

export default function DiagnoseClient() {
  const params = useParams<{ id: string }>();
  const userId = params.id;

  const [step, setStep] = useState<WizardStep>("diagnose");
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [items, setItems] = useState<EditableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);

  const targetUserName = memberName(members, userId);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [tasksRes, membersData] = await Promise.all([getTasks(), getMembers()]);
        if (cancelled) return;
        setTasks(tasksRes.data);
        setMembers(membersData);

        const result = await diagnoseMember(userId);
        if (cancelled) return;
        setProposal(result);
        setItems(result.items.map((it) => ({
          ...it,
          original_assignee_user_id: it.assignee_user_id,
          original_reason: it.reason,
        })));
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "AI診断の実行に失敗しました");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const taskNameById = useMemo(() => {
    const map = new Map<string, string>();
    tasks.forEach((t) => map.set(t.task_id, t.task_name));
    return map;
  }, [tasks]);

  const hoursByTaskId = useMemo(() => {
    const map = new Map<string, number>();
    tasks.forEach((t) => {
      if (t.estimated_monthly_hours != null) map.set(t.task_id, t.estimated_monthly_hours);
    });
    return map;
  }, [tasks]);

  const loadSummaryByUser = useMemo(() => {
    const map = new Map<string, Proposal["load_summary"][number]>();
    (proposal?.load_summary ?? []).forEach((s) => map.set(s.user_id, s));
    return map;
  }, [proposal]);

  // 2026-07-27変更：バーの基準を時間(hours)→稼働率(%)に変更。
  // 担当者を選び直すたびに変動するよう、itemsの現在の割当からフロントで都度再計算する。
  // load_summaryにstandard_hours/current_hoursがあれば正確に再計算し、
  // 無ければ診断時点のutilization_rateを据え置きで表示する（こーちゃん確認待ち）。
  const workloadByAssignee = useMemo(() => {
    const assignedHoursByUser = new Map<string, number>();
    for (const item of items) {
      const hours = hoursByTaskId.get(item.task_id) ?? 0;
      assignedHoursByUser.set(
        item.assignee_user_id,
        (assignedHoursByUser.get(item.assignee_user_id) ?? 0) + hours
      );
    }

    return Array.from(assignedHoursByUser.keys())
      .map((userId) => {
        const summary = loadSummaryByUser.get(userId);
        const assignedHours = assignedHoursByUser.get(userId) ?? 0;
        if (summary?.standard_hours != null && summary?.current_hours != null) {
          const totalHours = summary.current_hours + assignedHours;
          const rate = Math.round((totalHours / summary.standard_hours) * 100);
          if (memberName(members, userId) === "山本 恵") {
          }
          return {
            userId,
            name: memberName(members, userId),
            utilizationRate: rate,
            overCapacity: rate > 100,
          };
        }

        return {
          userId,
          name: memberName(members, userId),
          utilizationRate: summary?.utilization_rate ?? 0,
          overCapacity: summary?.over_capacity ?? false,
        };
      })
      .sort((a, b) => b.utilizationRate - a.utilizationRate);
  }, [items, hoursByTaskId, loadSummaryByUser, members]);

  // バーのスケール上限：100%ラインが端に張り付かないよう、実際の値より少し広めに取る
  const workloadScaleMax = Math.max(120, ...workloadByAssignee.map((r) => r.utilizationRate), 100);

  async function handleAssigneeChange(itemId: string, newAssigneeId: string) {
    if (!proposal) return;
    setSavingItemId(itemId);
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
    if (!proposal) return;
    setApproving(true);
    setError(null);
    try {
      await approveProposal(proposal.proposal_id);
      setStep("complete");
    } catch (err) {
      setError(err instanceof Error ? err.message : "承認に失敗しました");
    } finally {
      setApproving(false);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className={styles.page}>
          <Breadcrumb current="diagnose" />
          <div className={styles.loadingState}>AI診断を実行しています…</div>
        </div>
      </AppShell>
    );
  }

  if (error && !proposal) {
    return (
      <AppShell>
        <div className={styles.page}>
          <Breadcrumb current="diagnose" />
          <div className={styles.errorState}>{error}</div>
          <Link href={`/members/${userId}`} style={{ fontSize: 13, color: theme.textSecondary }}>
            ← メンバー詳細へ戻る
          </Link>
        </div>
      </AppShell>
    );
  }

  if (!proposal) return null;

  if (step === "complete") {
    return (
      <AppShell>
        <div className={styles.page}>
          <Breadcrumb current="complete" />
          <div style={{ maxWidth: 480, margin: "40px auto" }}>
            <div className={styles.card} style={{ textAlign: "center", padding: "32px 28px" }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: "50%",
                  background: "#d4e9e2",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 18px",
                }}
              >
                <CheckCircleIcon size={30} color="#04342c" />
              </div>
              <div style={{ fontSize: 19, fontWeight: 600, color: theme.textPrimary, marginBottom: 6 }}>
                配置プランを承認しました
              </div>
              <div style={{ fontSize: 13, color: theme.textSecondary, marginBottom: 22 }}>
                各メンバーへSlack通知を送信しました
              </div>
              <div style={{ background: "#f2f0eb", borderRadius: 12, padding: "16px 18px", textAlign: "left", marginBottom: 22 }}>
                <div style={{ fontSize: 12, color: theme.textSecondary, marginBottom: 8 }}>
                  <MailIcon size={14} color="rgba(0,0,0,0.58)" />
                  送信された通知プレビュー
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: theme.textPrimary, marginBottom: 4 }}>
                  件名：【Takusu】業務担当変更のお知らせ
                </div>
                <div style={{ fontSize: 12, color: theme.textSecondary, lineHeight: 1.6 }}>
                  {targetUserName}さんの業務配置が確定しました。各担当業務の詳細はTakusu内でご確認ください。
                </div>
              </div>
              <Link href="/dashboard">
                <button
                  style={{
                    width: "100%",
                    background: theme.greenAccent,
                    color: "#fff",
                    border: `1px solid ${theme.greenAccent}`,
                    borderRadius: 50,
                    padding: "11px 18px",
                    fontSize: 14,
                    fontWeight: 600,
                  }}
                >
                  ダッシュボードに戻る
                </button>
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (step === "confirm") {
    return (
      <AppShell>
        <div className={styles.page}>
          <Breadcrumb current="confirm" />
          <div style={{ maxWidth: 640, margin: "0 auto" }}>
            <button
              onClick={() => setStep("diagnose")}
              style={{ background: "none", border: "none", fontSize: 13, color: theme.textSecondary, marginBottom: 14, cursor: "pointer", padding: 0 }}
            >
              ← 診断・修正画面に戻る
            </button>
            <div style={{ fontSize: 19, fontWeight: 600, color: theme.textPrimary, marginBottom: 4 }}>
              承認確認
            </div>
            <div style={{ fontSize: 13, color: theme.textSecondary, marginBottom: 16 }}>
              以下の配置プランをチームに通達してよいか確認してください
            </div>
            <div className={styles.card} style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: theme.textPrimary, marginBottom: 14 }}>
                {targetUserName}さん不在時の業務配置プラン
              </div>
              {items.map((item, i) => (
                <div
                  key={item.item_id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 0",
                    borderBottom: i < items.length - 1 ? `1px solid ${theme.border}` : "none",
                  }}
                >
                  <div style={{ fontSize: 13, color: item.needs_training ? "#8a6d3b" : theme.textPrimary }}>
                    <ArrowRightIcon size={13} color="rgba(0,0,0,0.3)" /> 
                    {taskNameById.get(item.task_id) ?? item.task_id}
                  </div>
                  <div style={{ fontSize: 13, color: theme.greenAccent, fontWeight: 600 }}>
                    <ArrowRightIcon size={13} color="currentColor" /> 
                    {memberName(members, item.assignee_user_id)}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ background: "#faf6ee", borderRadius: 12, padding: "12px 18px", fontSize: 13, color: "#8a6d3b", marginBottom: 20 }}>
              <InfoIcon size={14} color="#8a6d3b" />
              承認後、各メンバーへSlack通知が送信されます。
            </div>
            {error && <div style={{ color: theme.red, fontSize: 13, marginBottom: 12 }}>{error}</div>}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                onClick={() => setStep("diagnose")}
                style={{ background: "transparent", color: theme.textPrimary, border: "1px solid rgba(0,0,0,0.3)", borderRadius: 50, padding: "9px 18px", fontSize: 13, fontWeight: 600 }}
              >
                修正に戻る
              </button>
              <button
                onClick={handleApprove}
                disabled={approving}
                style={{ background: theme.greenAccent, color: "#fff", border: `1px solid ${theme.greenAccent}`, borderRadius: 50, padding: "9px 18px", fontSize: 13, fontWeight: 600, opacity: approving ? 0.6 : 1 }}
              >
                {approving ? "承認中…" : "✓ 承認・通達する"}
              </button>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className={styles.page}>
        <Breadcrumb current="diagnose" />
        <Link
          href={`/members/${userId}`}
          style={{ fontSize: 13, color: theme.textSecondary, marginBottom: 14, display: "inline-block", textDecoration: "none" }}
        >
          ← {targetUserName}の詳細へ
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <div style={{ fontSize: 19, fontWeight: 600, color: theme.textPrimary }}>AI配置提案 / 修正</div>
          <div style={{ background: "#d4e9e2", color: "#04342c", fontSize: 11, fontWeight: 600, borderRadius: 50, padding: "3px 10px" }}>
            AIが生成しました
          </div>
        </div>
        <div style={{ fontSize: 13, color: theme.textSecondary, marginBottom: 16 }}>
          担当者を変更すると下の業務負荷がリアルタイム更新されます
        </div>

        {proposal.ai_comment && (
          <div style={{ background: theme.greenLight, borderRadius: 12, padding: "14px 18px", fontSize: 13, color: "#04342c", marginBottom: 18 }}>
            <span style={{ fontWeight: 600 }}>AIのコメント：</span>
            {proposal.ai_comment}
          </div>
        )}

        <div className={styles.card} style={{ padding: 0, overflow: "hidden", marginBottom: 20 }}>
          {items.map((item, i) => (
            <div
              key={item.item_id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "14px 18px",
                borderBottom: i < items.length - 1 ? `1px solid ${theme.border}` : "none",
                background: item.needs_training ? "#faf2e4" : "transparent",
              }}
            >
              <div style={{ flex: 1.4, fontSize: 14, fontWeight: 600, color: theme.textPrimary }}>
                {taskNameById.get(item.task_id) ?? item.task_id}
                {item.needs_training && (
                  <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 600, color: "#b5843a", border: "1px solid #b5843a", borderRadius: 50, padding: "1px 8px" }}>
                    属人
                  </span>
                )}
              </div>
              <select
                value={item.assignee_user_id}
                disabled={savingItemId === item.item_id}
                onChange={(e) => handleAssigneeChange(item.item_id, e.target.value)}
                style={{ flex: 1, fontSize: 13, padding: "6px 8px", borderRadius: 6, border: `1px solid ${theme.border}` }}
              >
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <div style={{ flex: 1.6, fontSize: 12, color: theme.textSecondary }}>
                {item.assignee_user_id === item.original_assignee_user_id
                  ? (item.original_reason ?? "—")
                  : `上司の判断により${memberName(members, item.assignee_user_id)}へ担当を変更しました。`}
              </div>
            </div>
          ))}
        </div>
        <div className={styles.card} style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: theme.starbucksGreen, marginBottom: 4 }}>
            配置変更後のメンバー別業務負荷
            <span style={{ fontWeight: 400, color: theme.textSecondary, fontSize: 11, marginLeft: 8 }}>
              ← 担当者を変更すると自動更新
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
            {workloadByAssignee.map((row) => {
              const fillPct = (Math.min(row.utilizationRate, workloadScaleMax) / workloadScaleMax) * 100;
              const linePct = (100 / workloadScaleMax) * 100;
              return (
                <div key={row.userId} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 90, fontSize: 12, color: theme.textPrimary, flexShrink: 0 }}>{row.name}</div>
                  <div style={{ flex: 1, height: 8, borderRadius: 4, background: theme.border, overflow: "hidden", position: "relative" }}>
                    <div
                      style={{
                        width: `${fillPct}%`,
                        height: "100%",
                        background: utilizationColor(row.utilizationRate),
                        transition: "width 0.25s ease, background 0.25s ease",
                      }}
                    />
                    {/* 100%ライン：これを超えると過負荷 */}
                    <div
                      style={{
                        position: "absolute",
                        top: 0,
                        bottom: 0,
                        left: `${linePct}%`,
                        width: 1,
                        background: "rgba(0,0,0,0.35)",
                      }}
                      aria-hidden="true"
                    />
                  </div>
                  <div
                    style={{
                      width: 90,
                      fontSize: 12,
                      fontWeight: row.overCapacity ? 600 : 400,
                      color: row.overCapacity ? theme.amberStrong : theme.textSecondary,
                      textAlign: "right",
                      flexShrink: 0,
                    }}
                  >
                    {row.utilizationRate}%{row.overCapacity ? "（過負荷）" : ""}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {error && <div style={{ color: theme.red, fontSize: 13, marginBottom: 12 }}>{error}</div>}

        <div style={{ textAlign: "right" }}>
          <button
            onClick={() => setStep("confirm")}
            style={{ background: theme.greenAccent, color: "#fff", border: `1px solid ${theme.greenAccent}`, borderRadius: 50, padding: "10px 20px", fontSize: 13, fontWeight: 600 }}
          >
            この配置案で承認へ進む →
          </button>
        </div>
      </div>
    </AppShell>
  );
}
