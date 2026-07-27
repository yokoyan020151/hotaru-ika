"use client";

import Link from "next/link";
import { theme, progressColor, utilizationColor } from "@/lib/theme";
import { avatarIcon, avatarBg } from "@/lib/avatar";
import type { MemberSummary } from "@/lib/api";
import styles from "@/styles/dashboard.module.css";

type Props = {
  members: MemberSummary[]; // 固定順（並び替えなし）で渡すこと
};

// 棚卸進捗（データ登録の進み具合）と稼働率（実労働÷標準稼働）は別軸の指標なので、
// 見た目上もはっきり分けて表示する。
// 2026-07-27 追加：属人業務の有無バッジ（右端）、稼働率ゲージ（utilization_rate）。
// 2026-07-27変更：右端の要対応/要確認/順調ラベルは廃止し、属人バッジをその位置に配置。
// utilization_rate等はバックエンド未実装だと値が来ないためoptional。値が無いメンバーはゲージ列を表示しない。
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
              {m.has_isolated_task && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: theme.amberStrong,
                    background: theme.amberTint,
                    borderRadius: 4,
                    padding: "2px 8px",
                    whiteSpace: "nowrap",
                  }}
                >
                  属人
                </span>
              )}
            </div>
            <div style={{ marginLeft: 8, color: theme.textSecondary, flexShrink: 0 }}>›</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
