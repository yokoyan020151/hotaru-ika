"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getTasks, getMembers, isIsolatedOrHighRisk } from "@/lib/tasks-api";
import type { TaskRow, Member } from "@/lib/tasks-api";
import { theme, riskColor } from "@/lib/theme";
import type { RiskLevel } from "@/lib/theme";
import { avatarIcon, avatarBg } from "@/lib/avatar";
import AppShell from "@/components/AppShell";
import Breadcrumb from "@/components/Breadcrumb";
import styles from "@/styles/dashboard.module.css";

// 2026-07-27変更：「属人」と「リスク高・中・低」は意味が異なる別軸の指標のため、
// 1つのラベルに合成せず、それぞれ独立したバッジとして表示する。
// （属人＝代替できる人がいない業務／リスク高中低＝影響度×難易度で算出したスコアの区分）
function taskRiskLabel(level: RiskLevel): string {
  switch (level) {
    case "high":
      return "リスク高";
    case "mid":
      return "リスク中";
    case "low":
    default:
      return "リスク低";
  }
}

export default function MemberDetailClient() {
  const params = useParams<{ id: string }>();
  const userId = params.id;

  const [allTasks, setAllTasks] = useState<TaskRow[] | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [isFallback, setIsFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [tasksRes, membersData] = await Promise.all([getTasks(), getMembers()]);
      setAllTasks(tasksRes.data);
      setIsFallback(tasksRes.isFallback);
      setMembers(membersData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "データの取得に失敗しました");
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

  const isolatedCount = memberTasks.filter((t) => t.is_isolated).length;
  const coverageRate =
    memberTasks.length > 0
      ? Math.round(((memberTasks.length - isolatedCount) / memberTasks.length) * 100)
      : null;
  const hasFlaggedTask = memberTasks.some((t) => isIsolatedOrHighRisk(t));

  if (loading) {
    return (
      <AppShell>
        <div className={styles.page}>
          <Breadcrumb current="detail" />
          <div className={styles.loadingState}>読み込み中です…</div>
        </div>
      </AppShell>
    );
  }

  if (error || !allTasks) {
    return (
      <AppShell>
        <div className={styles.page}>
          <Breadcrumb current="detail" />
          <div className={styles.errorState}>{error ?? "データを表示できませんでした。"}</div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className={styles.page}>
        <Breadcrumb current="detail" />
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
                background: avatarBg(userId),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
              }}
            >
              {avatarIcon(userId)}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ fontSize: 17, fontWeight: 600, color: theme.textPrimary }}>{memberName}</div>
                {hasFlaggedTask && (
                  <div style={{ fontSize: 12, fontWeight: 600, color: theme.amberStrong }}>要対応</div>
                )}
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 28, textAlign: "center" }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 600, color: theme.textPrimary }}>{memberTasks.length}件</div>
              <div style={{ fontSize: 12, color: theme.textSecondary }}>担当業務</div>
            </div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 600, color: theme.amberStrong }}>{isolatedCount}件</div>
              <div style={{ fontSize: 12, color: theme.textSecondary }}>属人業務</div>
            </div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 600, color: theme.starbucksGreen }}>{coverageRate ?? "—"}%</div>
              <div style={{ fontSize: 12, color: theme.textSecondary }}>カバー率</div>
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: theme.textPrimary }}>
            担当業務一覧
            <span style={{ fontWeight: 400, color: theme.textSecondary, fontSize: 12, marginLeft: 8 }}>
              左の線＝要対応業務（属人業務またはリスク高）
            </span>
          </div>
          {/* 2026-07-27追加：リスク高中低の算出ロジックの説明 */}
          <div style={{ fontSize: 11, color: theme.textSecondary, marginTop: 4, lineHeight: 1.6 }}>
            リスク高・中・低は「影響度×難易度」で算出したリスクスコア（1〜25点）に基づく区分です（1〜7点：低／8〜15点：中／16〜25点：高）。
            「属人」は別軸の指標で、その業務を代わりに対応できるメンバーがいない状態を指します。
          </div>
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
            return (
              <div
                key={task.task_id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "14px 18px",
                  borderLeft: `3px solid ${flagged ? theme.amberStrong : "transparent"}`,
                  borderBottom: i < memberTasks.length - 1 ? `1px solid ${theme.border}` : "none",
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: theme.textPrimary }}>
                    {task.task_name}
                  </div>
                  {task.required_skill && (
                    <div style={{ fontSize: 12, color: theme.textSecondary, marginTop: 2 }}>
                      必要スキル: {task.required_skill}
                    </div>
                  )}
                </div>
                {/* 2026-07-27変更：右端表示に戻す。「属人」バッジと「リスク高中低」バッジは分けたまま */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
                  {task.is_isolated && (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: theme.amberStrong,
                        background: theme.amberTint,
                        borderRadius: 4,
                        padding: "1px 6px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      属人
                    </span>
                  )}
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: riskColor(task.risk_level),
                      border: `1px solid ${riskColor(task.risk_level)}`,
                      borderRadius: 4,
                      padding: "1px 6px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {taskRiskLabel(task.risk_level)}
                  </span>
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
            <div style={{ fontSize: 14, fontWeight: 600, color: "#04342c" }}>AIに業務配置を診断させる</div>
            <div style={{ fontSize: 12, color: theme.amberStrong, marginTop: 2 }}>
              {memberName}さんが不在の場合の最適カバー案を自動生成します
            </div>
          </div>
          {memberTasks.length > 0 ? (
            <Link href={`/members/${userId}/diagnose`}>
              <button
                style={{
                  background: theme.greenAccent,
                  color: "#fff",
                  border: `1px solid ${theme.greenAccent}`,
                  borderRadius: 50,
                  padding: "9px 18px",
                  fontSize: 13,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                }}
              >
                AI診断を開始 →
              </button>
            </Link>
          ) : (
            <button
              disabled
              style={{
                background: theme.greenAccent,
                color: "#fff",
                border: `1px solid ${theme.greenAccent}`,
                borderRadius: 50,
                padding: "9px 18px",
                fontSize: 13,
                fontWeight: 600,
                whiteSpace: "nowrap",
                opacity: 0.5,
              }}
            >
              AI診断を開始 →
            </button>
          )}
        </div>
      </div>
    </AppShell>
  );
}
