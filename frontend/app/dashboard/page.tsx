"use client";

import { useCallback, useEffect, useState } from "react";
import { getCoverage, getMembers } from "@/lib/api";
import type { CoverageResponse, MembersResponse } from "@/lib/api";
import { theme, riskColor } from "@/lib/theme";
import CoverageDonutChart from "@/components/CoverageDonutChart";
import MemberTable from "@/components/MemberTable";
import AppShell from "@/components/AppShell";
import styles from "@/styles/dashboard.module.css";

export default function DashboardPage() {
  const [coverage, setCoverage] = useState<CoverageResponse | null>(null);
  const [members, setMembers] = useState<MembersResponse | null>(null);
  const [isFallback, setIsFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [coverageRes, membersRes] = await Promise.all([getCoverage(), getMembers()]);
      setCoverage(coverageRes.data);
      setMembers(membersRes.data);
      setIsFallback(coverageRes.isFallback || membersRes.isFallback);
    } catch {
      setError("データの取得に失敗しました。時間をおいて再度お試しください。");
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

  if (loading) {
    return (
      <AppShell>
        <div className={styles.page}>
          <div className={styles.loadingState}>読み込み中です…</div>
        </div>
      </AppShell>
    );
  }

  if (error || !coverage || !members) {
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
        <div className={styles.hero} style={{ position: "relative", overflow: "hidden" }}>
          <svg
            viewBox="0 0 220 120"
            style={{ position: "absolute", right: 0, bottom: 0, width: 220, height: 120, pointerEvents: "none" }}
            aria-hidden="true"
          >
            <circle cx="190" cy="90" r="14" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.8" />
            <circle cx="190" cy="90" r="30" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.8" />
            <circle cx="190" cy="90" r="46" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1.8" />
            <circle cx="190" cy="90" r="62" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="1.8" />
          </svg>
          <div style={{ position: "relative" }} className={styles.heroTitle}>こんにちは、田中さん</div>
          <div style={{ position: "relative" }} className={styles.heroSubtitle}>チームの引き継ぎ状況を確認しましょう</div>
        </div>

        {isFallback && (
          <div className={styles.fallbackNotice}>
            バックエンドAPIに接続できなかったため、確認用のダミーデータを表示しています。
          </div>
        )}

        <div className={styles.summaryGrid}>
          <div className={styles.card}>
            <div className={styles.cardTitleGreen} style={{ marginBottom: 12 }}>
              チーム全体の業務カバー率
            </div>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 20 }}>
              <CoverageDonutChart coverageRate={coverage.coverage_rate} />
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: theme.textPrimary, marginBottom: 4 }}>
                  {coverage.coverage_rate}%
                </div>
                <div style={{ fontSize: 12, color: theme.textSecondary }}>
                  バックアップ体制ありの業務比率
                </div>
              </div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardTitleGreen} style={{ marginBottom: 12 }}>
              チームリスクスコア
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: riskColor(coverage.risk_level) }}>
                {coverage.risk_label}
              </div>
            </div>
            <div style={{ fontSize: 12, color: theme.textSecondary, marginTop: 8 }}>
              {coverage.flagged_member_count}名の業務に偏りがあります
            </div>
          </div>
        </div>

        <MemberTable members={members.members} />
      </div>
    </AppShell>
  );
}
