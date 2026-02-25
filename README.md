# Medical Records + Community

医師入力カルテ、患者共有制御、および患者同士の交流フィードを備えたWebアプリケーション。

> **注意**: 表示名（ニックネーム）には実名を入力しないでください。匿名のニックネームを使用してください。

## 起動方法

### Backend (localhost:8000)
```bash
cd backend
source venv/bin/activate
python -m uvicorn main:app --reload
```

### Frontend (localhost:5173)
```bash
cd frontend
npm run dev
```

### Seed Data
```bash
curl -X POST http://localhost:8000/api/dev/seed
```

Seedにより以下が作成されます:
- 医師: `doctor1` / `password123`
- 患者: `patient1` / `password123` (表示名: さくら)
- 患者: `patient2` / `password123` (表示名: ひまわり)
- カルテ1件、投稿3件、リアクション1件、通知1件

## 技術スタック
- Backend: Python 3.13, FastAPI, SQLAlchemy 2.0 (async), aiosqlite
- Frontend: Vite + React + TypeScript + TailwindCSS
- Auth: JWT (HttpOnly Cookie)
- DB: SQLite (backend/app.db)
