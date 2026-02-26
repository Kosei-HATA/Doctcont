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

> **Safari/WebKit対応**: `vite.config.ts` に `/api` プロキシが設定されているため、dev環境ではCORSなしで動作します。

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
- Auth: JWT (Bearer token in localStorage)
- DB: SQLite (backend/app.db)

---

## Google Cloud Run デプロイ

### 前提条件
```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com containerregistry.googleapis.com
```

### 手順

**1. バックエンドを先にデプロイ**（URLを取得するため）
```bash
cd backend
gcloud run deploy aflac-backend \
  --source . \
  --region asia-northeast1 \
  --allow-unauthenticated \
  --set-env-vars "SECRET_KEY=your-secret,DATABASE_URL=sqlite+aiosqlite:///app.db" \
  --memory 512Mi

# デプロイ後にURLを取得 (例: https://aflac-backend-xxxx-an.a.run.app)
BACKEND_URL=$(gcloud run services describe aflac-backend --region asia-northeast1 --format='value(status.url)')
```

**2. バックエンドのCORSにフロントエンドURLを追加**（後でもう一度更新）
```bash
gcloud run services update aflac-backend \
  --region asia-northeast1 \
  --set-env-vars "ALLOWED_ORIGINS=https://aflac-frontend-xxxx-an.a.run.app"
```

**3. フロントエンドをデプロイ**
```bash
cd frontend
gcloud run deploy aflac-frontend \
  --source . \
  --region asia-northeast1 \
  --allow-unauthenticated \
  --set-env-vars "BACKEND_URL=${BACKEND_URL}" \
  --memory 256Mi
```

> フロントエンドのnginxが `/api/*` をバックエンドへプロキシするため、`VITE_API_URL` の設定は不要です。

### Cloud Build（CI/CD）を使う場合
```bash
# substitutionsでBACKEND_URLを指定してCloud Buildを実行
gcloud builds submit \
  --config cloudbuild.yaml \
  --substitutions _REGION=asia-northeast1,_BACKEND_URL=https://aflac-backend-xxxx-an.a.run.app
```

### 環境変数（バックエンド）
| 変数 | 説明 | デフォルト |
|------|------|---------|
| `SECRET_KEY` | JWT署名キー | `dev-secret-key-change-in-production` |
| `DATABASE_URL` | SQLAlchemy DB URL | `sqlite+aiosqlite:///app.db` |
| `ALLOWED_ORIGINS` | CORS許可オリジン（カンマ区切り） | `http://localhost:5173` |
| `ADMIN_PASSWORD` | 初期adminパスワード | `admin` |

### 環境変数（フロントエンドnginx）
| 変数 | 説明 |
|------|------|
| `BACKEND_URL` | バックエンドCloud RunのURL（末尾スラッシュなし） |
