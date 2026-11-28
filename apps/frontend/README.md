# Smart AgriTech: frontend

Next.js 16 (App Router, cache components) + React 19 + Tailwind CSS 4. See the [root README](../../README.md) for the full architecture.

## Run

```bash
npm install
cp .env.example .env.local      # NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
npm run dev                     # http://localhost:3001
npm run lint && npm run build
```

## Structure

| Path | Contents |
| --- | --- |
| `src/app/(auth)` | Login and register |
| `src/app/(dashboard)` | Dashboard, scanner, advisor chat, outbreak map, community |
| `src/app/knowledge` | Public knowledge base (index + `[slug]` guides) |
| `src/components` | Feature components (`advisor`, `auth`, `knowledge`, `landing`, `layout`, `map`, `scan`) and shadcn `ui` primitives |
| `src/lib` | API client, R2 upload helper, offline ONNX inference, scan handoff, safe redirects |
| `src/i18n` | EN/BG dictionaries (`messages/*.ts`), language provider, crop and disease taxonomy |
| `src/proxy.ts` | Route protection for `/dashboard`, `/scan`, `/advisor` |
| `public/models` | Offline classifier (`mobilenetv4_plant_disease.onnx`: v2 EfficientNet-B0, legacy filename), `classes.json`, dataset credits |
| `public/samples` | Sample photos for the scanner (see `CREDITS.md`) |

Security headers (CSP `frame-ancestors`, X-Frame-Options, HSTS, nosniff, Permissions-Policy) are set in `next.config.ts`.
