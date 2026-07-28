# ======================================================
# backend/main.py — Takusu バックエンド API（起動確認用の最小構成）
# ======================================================
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers.proposals import router as proposals_router
from routers.dashboard import router as dashboard_router
from routers.tasks import router as tasks_router


app = FastAPI()
app.include_router(proposals_router)

import os

# --- CORS設定：環境変数 CORS_ORIGINS で切替（カンマ区切り、末尾スラッシュは除去） ---
origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
origins = [o.strip().rstrip("/") for o in origins if o.strip()]
if not origins:
    origins = ["http://localhost:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# --- ヘルスチェック（稼働確認用）---
@app.get("/")
def read_root():
    return {"message": "Takusu API is running!", "version": "week9"}

#APIを2本実装
app.include_router(dashboard_router)
app.include_router(tasks_router)