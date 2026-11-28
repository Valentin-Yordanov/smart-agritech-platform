# Smart AgriTech: backend API

NestJS 12 + Prisma 6 on PostgreSQL/PostGIS, BullMQ on Redis, Cloudflare R2 storage. All routes are under `/api/v1`. See the [root README](../../README.md) for the full architecture.

## Run

```bash
npm install
cp .env.example .env            # fill in DATABASE_URL, REDIS_URL, JWT secrets, R2_*, INTERNAL_API_KEY
npx prisma migrate deploy
npm run start:dev               # http://localhost:3000/api/v1, Swagger at /api/docs outside production
npm test && npm run lint
```

## Modules

| Module | Routes | Notes |
| --- | --- | --- |
| `auth` | `POST /auth/register`, `/auth/login`, `/auth/logout`, `GET /auth/me` | bcrypt (12 rounds), JWT in HttpOnly cookies, 5 requests/min, generic login errors |
| `diagnosis` | `POST /diagnoses/queue`, `GET /diagnoses/:id`, `GET /diagnoses/outbreaks` | BullMQ worker fetches the photo from R2 and calls the AI service; owner-only reads |
| `chat` | `/chat/threads` (CRUD), `POST /chat/threads/:id/messages` | RAG advisor; optional attachments (private bucket, ownership and daily quota checks) |
| `community` | `/community/posts`, `/community/posts/:id/comments` | Authors and admins can delete |
| `storage` | `POST /storage/upload-url` | Presigned R2 PUT with signed type and size (max 10 MB); `chat` folder goes to the private bucket |
| `users` | (internal) | User lookups for auth |

Roles: `USER` (default) and `ADMIN`. Admins can additionally delete any Community post or comment; everything else is owner-only for both roles. Create or promote an admin with `ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin`. Security setup is in `src/main.ts` (helmet, CORS, validation) and `src/common/security.ts` (secrets, upload key patterns, internal API key).
