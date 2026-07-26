"use client";

import Link from "next/link";
import { theme, riskColor, riskLabel, progressColor, utilizationColor } from "@/lib/theme";
import { avatarIcon, avatarBg } from "@/lib/avatar";
import type { MemberSummary } from "@/lib/api";
import styles from "@/styles/dashboard.module.css";

type Props = {
  members: MemberSummary[]; // 固定順（並び替えなし）で渡すこと
};

// 棚卸進捗（データ登録の進み具合）とリスク評価（属人化リスク）は別軸の指標なので、
// 見た目上もはっきり分けて表示する。進捗バーの色は常に一定（House Green系）にし、
// リスクは右端に文字ラベルとして独立させる。
// 2026-07-27 追加：属人業務の有無バッジ、稼働率ゲージ（utilization_rate）。
// utilization_rate等はバックエンド確認中のためoptional。値が無いメンバーはゲージ列を表示しない。
export default function MemberTable({ members }: Props) {
  return (
    <div className={styles.card}>
      <div className={styles.cardTitleGreen}>
        メンバー別状況
        <span style={{ fontWeight: 400, color: theme.textSecondary, fontSize: 12, marginLeft: 8 }}>
          クリックして詳細へ
        </span>
      </div>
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
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: avatarBg(m.member_id),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 17,
                flexShrink: 0,
              }}
            >
              {avatarIcon(m.member_id)}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: theme.textPrimary,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {m.name}
                </div>
                {m.has_isolated_task && (
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      color: theme.amberStrong,
                      background: theme.amberTint,
                      borderRadius: 4,
                      padding: "2px 6px",
                      flexShrink: 0,
                    }}
                  >
                    属人
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12, color: theme.textSecondary }}>{m.status}</div>
            </div>
            <div style={{ width: 110, flexShrink: 0 }}>
              <div className={styles.progressTrack}>
                <div
                  className={styles.progressFill}
                  style={{ width: `${m.progress_rate}%`, background: progressColor() }}
                />
              </div>
              <div style={{ fontSize: 11, color: theme.textSecondary, marginTop: 4 }}>
                棚卸進捗 {m.progress_rate}%
              </div>
            </div>
            {m.utilization_rate !== undefined && (
              <div style={{ width: 110, flexShrink: 0 }}>
                <div className={styles.progressTrack}>
                  <div
                    className={styles.progressFill}
                    style={{
                      width: `${Math.min(m.utilization_rate, 100)}%`,
                      background: utilizationColor(m.utilization_rate),
                    }}
                  />
                </div>
                <div style={{ fontSize: 11, color: theme.textSecondary, marginTop: 4 }}>
                  稼働率 {m.utilization_rate}%
                </div>
              </div>
            )}
            <div style={{ width: 70, flexShrink: 0, textAlign: "right" }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: riskColor(m.risk_level) }}>
                {riskLabel(m.risk_level)}
              </span>
            </div>
            <div style={{ marginLeft: 8, color: theme.textSecondary, flexShrink: 0 }}>›</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
