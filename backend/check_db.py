import sqlite3

DB_PATH = "takusu_local.db"   # ← 実際のファイル名に変更

conn = sqlite3.connect(DB_PATH)
conn.row_factory = sqlite3.Row

# 1. テーブル一覧と件数
print("=== テーブル ===")
tables = conn.execute(
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
).fetchall()
for t in tables:
    count = conn.execute(f"SELECT COUNT(*) FROM {t['name']}").fetchone()[0]
    print(f"{t['name']:35} {count:>5} 件")

# 2. job_rank に実際どんな値が入っているか
print("\n=== job_rank の実際の値 ===")
for r in conn.execute(
    "SELECT job_rank, COUNT(*) AS c FROM users GROUP BY job_rank"
):
    print(f"  {r['job_rank']!r}  {r['c']}人")

# 3. employment_type も同様
print("\n=== employment_type の実際の値 ===")
for r in conn.execute(
    "SELECT employment_type, COUNT(*) AS c FROM users GROUP BY employment_type"
):
    print(f"  {r['employment_type']!r}  {r['c']}人")

conn.close()