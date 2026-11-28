# Smart AgriTech: AI service

FastAPI service for plant disease inference (ONNX Runtime, CPU) and the RAG agronomy advisor (ChromaDB + Groq). Only the backend calls it: every route except `/health/*` requires the `X-Internal-API-Key` header. See the [root README](../../README.md) for the full architecture.

## Pipeline

```mermaid
flowchart LR
  A[Image] --> B[YOLO11n detector<br/>leaf, fruit, ear, pest]
  B --> C[Padded crops + full image]
  C --> D[EfficientNet-B0 classifier<br/>266 classes, 50 crops]
  D --> E{confidence ≥ 0.75?}
  E -- yes --> F[Diagnosis + treatment]
  E -- no --> G[UNCERTAIN: retake photo]
```

| Model | File | Input / output | Size, CPU (1 thread) |
| --- | --- | --- | --- |
| Detector | `app/models/yolo11n_leaf.onnx` | `images` [1,3,640,640] | 10.7 MB, ~100 ms |
| Classifier (v2 EfficientNet-B0, legacy filename) | `app/models/mobilenetv4_plant_disease.onnx` | `input` [1,3,224,224] → `logits` | 17.4 MB, ~18 ms |
| Labels and treatments | `app/models/classes.json` | | |

Evaluation details: `docs/model_reports/v2/report.md`. Training notebook: `notebooks/agritech_model_training_v2.ipynb`.

## Endpoints

| Route | Purpose |
| --- | --- |
| `GET /health/liveness`, `/health/readiness` | Probes (public) |
| `POST /api/v1/detect`, `/classify`, `/diagnose` | Detection, classification and the full pipeline (multipart `file`) |
| `POST /api/v1/rag/chat` | Text advisor (`query`, `history`, `diagnosis_context`) using `GROQ_MODEL` |
| `POST /api/v1/rag/chat-with-attachments` | Multipart: `message`, `history`, `diagnosis_context`, `language` (`en`/`bg`), up to 4 `files` |

How attachments are handled:
- **File type** comes from the file's magic bytes, never from its name.
- **PDF**: up to 20 pages are read. **DOCX**: zip-bomb checks run first. **CSV/TXT**: must be UTF-8. All documents share a 12,000-character limit.
- **Images**: re-encoded to a JPEG of at most 1280 px, kept within Groq's 4 MB base64 limit, and run through the ONNX pipeline.
- **Model routing**: requests with photos use `GROQ_VISION_MODEL`. If that call fails, the answer comes from `GROQ_MODEL` using the ONNX summary instead.
- **Prompt-injection defence**: document text is wrapped in `<attached_document>` tags, and the system prompt treats it as untrusted data.

Swagger (`/docs`) is disabled when `ENV=production`.

## Run

```bash
python -m venv venv && venv/Scripts/activate      # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                               # GROQ_API_KEY, INTERNAL_API_KEY, ENV=development
python scripts/ingest_knowledge.py                 # data/agronomy/*.md -> data/chroma_db
uvicorn app.main:app --port 8000 --reload
python -m pytest -q
```

`ENV` defaults to `production`. In production, a missing `INTERNAL_API_KEY` makes every protected route answer 503, so the service stays closed instead of open.

## Docker / Cloud Run

```bash
docker build -t agritech-ai .
docker run -p 8000:8000 --env-file .env agritech-ai
```

The image builds the ChromaDB knowledge base during `docker build`, so the deployed advisor has its guides. Give the Cloud Run service at least 1 GiB of memory.

## Scripts

| Script | Purpose |
| --- | --- |
| `scripts/ingest_knowledge.py` | Chunk, embed and store the agronomy guides in ChromaDB |
| `scripts/export_yolo.py` | Export trained YOLO weights to ONNX |
| `scripts/export_mobilenetv4.py` | Export the v1 MobileNetV4 classifier (v2 is exported from the training notebook) |
| `scripts/generate_gradcam.py` | Grad-CAM heatmap showing which part of a photo the classifier used |
