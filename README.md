# Smart AgriTech

**Photograph a sick plant, get a diagnosis in seconds, even offline, then ask an AI agronomist what to do about it.**

Smart AgriTech is a bilingual (English/Bulgarian) web platform for crop disease detection and agronomic advice:

- **Two-stage disease detection.** A detector finds leaves, fruits, ears and pests, and a classifier names the disease (266 classes across 50 crops). It runs in the cloud or fully offline in the browser.
- **Multimodal AI advisor.** A RAG chatbot answers from a curated agronomy knowledge base. It can read photos and documents (PDF, DOCX, CSV, TXT) the farmer attaches.
- **Outbreak map.** Geotagged scans show where diseases are spreading.
- **Community.** Farmers discuss cases and admins moderate.

## Why it was built

Crop diseases are often spotted too late. Expert advice is slow or expensive, and fields frequently have poor connectivity.

Smart AgriTech needs only a phone camera. The scanner still works offline, and it says "uncertain" instead of guessing when it isn't confident (below 75%). The advisor grounds its answers in verified guides, covering treatments, safety intervals and prevention, rather than inventing them.

## How it works

```mermaid
flowchart LR
  U["Next.js 16 web app<br/>EN/BG · offline ONNX (WASM)"] -->|REST + cookies| B["NestJS API<br/>auth · scans · chat · community"]
  U -->|presigned upload| R2[("Cloudflare R2<br/>public + private buckets")]
  B --> DB[("Neon PostgreSQL<br/>Prisma")]
  B --> Q[("Redis queue<br/>BullMQ")]
  B -->|internal API key| AI["FastAPI AI service"]
  AI --> M["ONNX Runtime<br/>YOLO11n + EfficientNet-B0"]
  AI --> K[("ChromaDB<br/>agronomy guides")]
  AI --> G["Groq LLMs<br/>gpt-oss-120b · qwen3.8-27b"]
```

| Part | What it does | Stack |
| --- | --- | --- |
| **Frontend** (`apps/frontend`) | UI and offline in-browser inference | Next.js 16, React 19, Tailwind CSS 4, ONNX Runtime Web, Leaflet |
| **Backend** (`apps/backend`) | Auth, ownership rules, rate limits, uploads, job queue | NestJS, Prisma, Neon PostgreSQL, BullMQ, Cloudflare R2 (public scans, private chat files) |
| **AI service** (`apps/ai-service`) | Vision pipeline and RAG advisor | FastAPI, ONNX Runtime, ChromaDB, Groq `openai/gpt-oss-120b` (text) and `qwen/qwen3.8-27b` (vision) |

**What happens to a scan:** the photo uploads straight to R2 → the API queues a job → the AI service detects plant parts with YOLO11n, classifies each crop with EfficientNet-B0, and drops anything below 75% confidence → the result and treatment appear in the app. From there, *Consult AI* opens the advisor with the photo and diagnosis already attached.

**Model quality (v2):** 93% top-1 accuracy on the held-out test set and about 50% on real field photos. That gap is why the app shows its confidence and refuses to guess. Full report: [`docs/model_reports/v2/report.md`](docs/model_reports/v2/report.md).

**Security:** HttpOnly JWT cookies, bcrypt, rate limiting, strict CORS and CSP, owner-only data access, signed upload size and type, a private bucket for chat files, and service-to-service API keys.

## Getting started

You need Node.js 20.19+, Python 3.11+, Docker (for local Postgres and Redis) and a free [Groq API key](https://console.groq.com).

```bash
docker compose up -d                                    # PostgreSQL (PostGIS) + Redis

# AI service: http://localhost:8000
cd apps/ai-service
python -m venv venv && source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                    # set GROQ_API_KEY, INTERNAL_API_KEY, ENV=development
python scripts/ingest_knowledge.py                      # build the knowledge base
uvicorn app.main:app --port 8000

# Backend: http://localhost:3000/api/v1
cd apps/backend
npm install
cp .env.example .env                                    # database, Redis, R2, same INTERNAL_API_KEY
npx prisma migrate deploy
npm run start:dev

# Frontend: http://localhost:3001
cd apps/frontend
npm install
cp .env.example .env.local
npm run dev
```

Every variable is documented in the `.env.example` files ([ai-service](apps/ai-service/.env.example), [backend](apps/backend/.env.example), [frontend](apps/frontend/.env.example)). To create a demo admin account, run `npm run seed:admin` in `apps/backend` with `ADMIN_EMAIL` and `ADMIN_PASSWORD` set.

**Tests:** `python -m pytest` (ai-service), `npm test` (backend), `npm run lint && npm run build` (frontend).

More detail: [frontend](apps/frontend/README.md) · [backend](apps/backend/README.md) · [AI service](apps/ai-service/README.md) · [datasets and licences](docs/datasets.md)

## License

[GNU General Public License v3.0](LICENSE). Training data licences and image credits are listed in [`docs/datasets.md`](docs/datasets.md) and `apps/frontend/public/models/`.
