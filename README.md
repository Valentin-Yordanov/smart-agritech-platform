# Smart AgriTech

AI plant disease diagnostics and agronomy advice for farmers, in English and Bulgarian.

A farmer photographs a sick plant. Two ONNX models find the leaves, fruits and pests in the photo and name the disease, in the cloud or fully offline in the browser. A retrieval-augmented (RAG) advisor then explains treatment, safety intervals and prevention. It answers from a curated agronomy knowledge base and can read photos and documents the farmer attaches. Geotagged scans feed a regional outbreak map.

## Features

- **Scanner**: cloud pipeline (YOLO11n detector + disease classifier, 266 classes across 50 crops), or offline in-browser inference with ONNX Runtime Web (WASM). Results below a 0.75 confidence threshold are reported as *uncertain* instead of guessed.
- **AI advisor (RAG)**: ChromaDB retrieval over 15 agronomy guides, answered by Groq `openai/gpt-oss-120b`.
  - **Attachments**: JPEG/PNG/WEBP photos and PDF/TXT/CSV/DOCX documents (up to 4 files, 3 photos, 10 MB each).
  - **Vision**: photos go to `qwen/qwen3.8-27b`; if that fails, the answer falls back to the text model with the on-device model's summary.
  - **From the scanner**: "Consult AI" opens the advisor with the scan photo and diagnosis already attached.
- **Outbreak map**: Leaflet map of geotagged, non-healthy scans, with filters.
- **Community**: posts, comments and photos, with moderation by authors and admins.
- **Knowledge base**: guides for each crop and disease, with search and filters.
- **Bilingual UI**: every page in English and Bulgarian, switchable at any time.
- **Security**: JWT in HttpOnly cookies, bcrypt, rate limiting, helmet and CSP headers, strict CORS, per-user ownership checks, presigned R2 uploads with signed size and type, a private bucket for chat files, an internal API key between services, and a daily attachment quota.

## Architecture

```mermaid
flowchart LR
  U[Browser<br/>Next.js 16 on Vercel] -- REST /api/v1 + cookies --> B[NestJS API<br/>Cloud Run :8080]
  U -- presigned PUT/GET --> R2[(Cloudflare R2<br/>public: scans, community<br/>private: chat files)]
  U -. offline WASM .-> M1[ONNX classifier in browser]
  B --> PG[(Neon PostgreSQL + PostGIS<br/>Prisma)]
  B --> Q[(Upstash Redis<br/>BullMQ jobs)]
  B -- X-Internal-API-Key --> AI[FastAPI AI service<br/>Cloud Run :8000]
  B --> R2
  AI --> ONNX[ONNX Runtime CPU<br/>YOLO11n + EfficientNet-B0]
  AI --> C[(ChromaDB<br/>agronomy guides)]
  AI --> G[Groq API<br/>gpt-oss-120b / qwen3.8-27b]
```

| Layer | Stack |
| --- | --- |
| Frontend (`apps/frontend`) | Next.js 16 (App Router, cache components), React 19, Tailwind CSS 4, shadcn/base-ui, Leaflet, onnxruntime-web, react-markdown |
| Backend (`apps/backend`) | NestJS 12, Prisma 6, PostgreSQL + PostGIS (Neon), BullMQ on Redis (Upstash), Passport JWT, @nestjs/throttler, helmet, AWS SDK v3 for R2 |
| AI service (`apps/ai-service`) | FastAPI, ONNX Runtime, OpenCV, Pillow, ChromaDB, sentence-transformers (all-MiniLM-L6-v2), Groq SDK, pypdf, python-docx |
| Models (v2) | YOLO11n detector (leaf, fruit, ear, pest; 640×640) and EfficientNet-B0 classifier (266 classes, 224×224). The classifier file keeps its v1 name, `mobilenetv4_plant_disease.onnx`, so the API contract is unchanged. |

## Repository layout

```
apps/
  frontend/     Next.js app (src/app routes, src/components, src/lib, src/i18n)
  backend/      NestJS API (src/modules/{auth,users,diagnosis,chat,community,storage}, prisma/)
  ai-service/   FastAPI service (app/api, app/services, app/models, data/agronomy, scripts, tests)
docs/           Dataset sources and licences, v2 model evaluation report
notebooks/      Google Colab training notebooks (v2 = agritech_model_training_v2.ipynb; archive/ = superseded runs)
docker/         Local PostGIS init script used by docker-compose.yml
```

## Model quality (v2, from `docs/model_reports/v2/report.md`)

| Test set | Top-1 accuracy |
| --- | --- |
| Same-source test split | 93.0% |
| Real-world field photos | 50.3% |
| Non-plant images recognised as "not a plant" | 99.8% |

Field accuracy is much lower than lab accuracy, so the app shows confidence and refuses to guess below 0.75. Detector mAP@50: leaf 0.94, ear 0.91, pest 0.74, fruit 0.70. The classifier runs in about 18 ms on one CPU thread.

## Running locally

Prerequisites: Node.js 20.19+ (or 22.12+), Python 3.11+, and either Docker (for the local Postgres and Redis) or free Neon and Upstash databases. A free Groq API key is needed for the advisor.

```bash
# 1. Databases (or use Neon + Upstash URLs instead)
docker compose up -d

# 2. AI service  (http://localhost:8000)
cd apps/ai-service
python -m venv venv && venv/Scripts/activate     # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                              # set GROQ_API_KEY, INTERNAL_API_KEY, ENV=development
python scripts/ingest_knowledge.py                # builds data/chroma_db from data/agronomy
uvicorn app.main:app --port 8000 --reload

# 3. Backend  (http://localhost:3000/api/v1)
cd apps/backend
npm install
cp .env.example .env                              # DATABASE_URL, REDIS_URL, R2_*, same INTERNAL_API_KEY
# local docker: postgresql://postgres:postgrespassword@localhost:5432/agritech_db and redis://localhost:6379
npx prisma migrate deploy
npm run start:dev

# 4. Frontend  (http://localhost:3001)
cd apps/frontend
npm install
cp .env.example .env.local
npm run dev
```

Generate secrets with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.

### Environment variables

| App | Variable | Purpose |
| --- | --- | --- |
| backend | `DATABASE_URL`, `REDIS_URL` | Neon PostgreSQL and Upstash Redis |
| backend | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | At least 32 characters; production refuses to start without them |
| backend | `CORS_ORIGIN` | Comma-separated frontend origins (required in production) |
| backend | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Cloudflare R2 credentials |
| backend | `R2_BUCKET_NAME`, `R2_PUBLIC_DOMAIN` | Public bucket for scans and community images |
| backend | `R2_PRIVATE_BUCKET_NAME` | Private bucket for chat attachments |
| backend | `AI_SERVICE_URL`, `INTERNAL_API_KEY` | AI service address and shared secret |
| backend | `CHAT_ATTACHMENT_DAILY_LIMIT` | Messages with files per user per 24 h (default 20) |
| ai-service | `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_VISION_MODEL` | LLM access and model choice |
| ai-service | `INTERNAL_API_KEY`, `ENV` | Must match the backend; `ENV=production` rejects calls without the key |
| frontend | `NEXT_PUBLIC_API_URL` | Public URL of the backend `/api/v1` |

The full lists with defaults are in each app's `.env.example`. Real `.env` files are git-ignored.

## Tests

```bash
cd apps/ai-service && python -m pytest -q     # inference, RAG routing, attachments, internal-key auth
cd apps/backend && npm test && npm run lint   # unit tests (auth, chat, community) + oxlint
cd apps/frontend && npm run lint && npm run build
```

## Deployment

- **Frontend**: Vercel, with `NEXT_PUBLIC_API_URL` set.
- **Backend**: Cloud Run from `apps/backend/Dockerfile` (port 8080). Run `npx prisma migrate deploy` before each release that has migrations.
- **AI service**: Cloud Run from `apps/ai-service/Dockerfile` (port 8000, at least 1 GiB of memory). The image builds the ChromaDB knowledge base during the build.
- **Storage**: Cloudflare R2.
  - The public bucket (r2.dev) holds `uploads/scans` and `uploads/community`.
  - The private bucket holds `uploads/chat/<userId>/…`. Give it a CORS rule for the frontend origin and a 30-day lifecycle rule on `uploads/chat/`.
- **Free tiers**: every service above runs on its free tier.

## Data and licences

- Training datasets, licences and per-image attributions: `docs/datasets.md`, plus `DATASET_CREDITS.csv` and `IMAGE_ATTRIBUTIONS.csv` in `apps/frontend/public/models/`.
- Sample photos: `apps/frontend/public/samples/CREDITS.md`.
- Some training sources are CC BY-NC, which is acceptable for this non-commercial student project.
