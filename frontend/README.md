# F-01〜04結合 申し送り対応（2026-07-25）

こーちゃんの申し送りPDFのうち、フロント宛の②④⑤（②=No.29導線、④=承認後UI、
⑤=①のis_isolated対応）を実装しました。①（バックエンドのis_isolated追加）は
こーちゃん側の対応待ちですが、フロント側は先に受け口を作ってあります。

## 配置場所

| ファイル | 配置先 | 種別 |
|---|---|---|
| `lib/tasks-api.ts` | `frontend/lib/tasks-api.ts` | 上書き |
| `components/TaskListTable.tsx` | `frontend/components/TaskListTable.tsx` | 上書き |
| `components/MemberTable.tsx` | `frontend/components/MemberTable.tsx` | 上書き |
| `components/Toast.tsx` | `frontend/components/Toast.tsx` | 新規 |
| `app_tasks_page.tsx` | `frontend/app/tasks/page.tsx` | 上書き（リネームして配置） |
| `app_dashboard_page.tsx` | `frontend/app/dashboard/page.tsx` | 上書き（リネームして配置） |

`DiagnoseModal.tsx`・`lib/api.ts`・`lib/theme.ts`・`components/CoverageDonutChart.tsx`・
`components/MemberRiskBarChart.tsx`は変更していません。

## ①：is_isolated 対応

- `TaskRow`型に`is_isolated: boolean`を追加
- 新しい関数`isIsolatedOrHighRisk()`で `risk_level === "high" || is_isolated === true` を判定
- 赤背景（左線）・AI診断ボタンの表示条件をこの関数に統一
- 状態ラベルも見直し：`is_isolated === true`のときは、risk_levelの値に関わらず
  「属人・要対応」を優先表示（代替0人は常に緊急扱いにするため）

**こーちゃん側で`GET /api/tasks`のレスポンスに`is_isolated`が追加され次第、
フロント側は追加の修正なしでそのまま反映されます**（型定義が対応済みのため）。

## ②：No.29（ダッシュボード→AI診断の導線）

- `MemberTable.tsx`に、`risk_level === "high"`のメンバー行にAI診断ボタンを追加
- クリックすると`/tasks`側と同じ`DiagnoseModal`が開き、その場で診断・手修正・承認ができます
- 引き継ぎ先ドロップダウン用のメンバー一覧（`GET /api/members`）は、ボタンを初めて押したタイミングで遅延取得します

### 要確認：`member.member_id`について
`POST /api/members/{user_id}/diagnose`には`member.member_id`をそのまま渡しています。
`GET /api/dashboard/members`のレスポンスの`member_id`が、実際のbackendの`user_id`と
同じ値であることを前提にしています。もし別のID体系であれば、`MemberTable.tsx`内の
該当箇所（`diagnoseMember(member.member_id)`）を実際のIDに差し替えてください。

## ③：承認後のUI反映

- 新規`components/Toast.tsx`：右下に3秒間表示される軽量トースト（ライブラリ追加なし）
- 承認成功時（`DiagnoseModal`内の承認ボタン→`onApproved`）に
  1. モーダルを閉じる
  2. 「配置プランを承認しました」のトーストを表示
  3. `/tasks`・`/dashboard`それぞれの一覧を再取得（`getTasks()`/`getMembers()`等を再実行）
- `/tasks`と`/dashboard`の両方に組み込み済みです

## 動作確認の観点

- `/tasks`で属人業務（`is_isolated: true`、ダミーデータでは「役員会議の議事録作成」）が
  risk_levelがmidでも赤背景＋AI診断ボタン付きで表示されるか
- `/dashboard`のメンバー一覧から、リスク高のメンバーでAI診断→承認まで完了できるか
- 承認後、モーダルが閉じてトーストが出て、一覧の表示が更新されるか（今はダミーデータなので
  見た目上大きな変化はありませんが、`GET /api/tasks`が本番で接続されると反映が確認できます）

## 未対応・要相談のまま残っているもの

- 受注班宛の①③⑥（存在しないIDでの500エラー、「0件あります」の文言、draft蓄積）はバックエンド側の対応のため、フロントからは対応していません
- カバー率の定義（1人以上／2人以上）はチームで相談中とのことなので、フロント側は現状の定義のまま据え置いています
