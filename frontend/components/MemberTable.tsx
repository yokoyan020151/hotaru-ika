"use client";

import Link from "next/link";
import { theme, riskColor, riskLabel, progressColor } from "@/lib/theme";
import { avatarIcon, avatarBg } from "@/lib/avatar";
import type { MemberSummary } from "@/lib/api";
import styles from "@/styles/dashboard.module.css";

type Props = {
  members: MemberSummary[]; // 固定順（並び替えなし）で渡すこと
};

// 棚卸進捗（データ登録の進み具合）とリスク評価（属人化リスク）は別軸の指標なので、
// 見た目上もはっきり分けて表示する。進捗バーの色は常に一定（House Green系）にし、
// リスクは右端に文字ラベルとして独立させる。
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
              <div style={{ fontSize: 14, fontWeight: 600, color: theme.textPrimary }}>
                {m.name}
              </div>
              <div style={{ fontSize: 12, color: theme.textSecondary }}>{m.status}</div>
            </div>
            <div style={{ width: 130, flexShrink: 0 }}>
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
