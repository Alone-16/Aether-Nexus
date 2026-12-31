# Aether Nexus

Unified command deck and constellation hub connecting the Aether ecosystem (**Codex**, **Archive**, **Chronicle**, **Tracker**) and satellite sites.

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, lucide-react
- **Backend:** Cloudflare Workers + Static Assets (`[assets]`), D1
- **Tests:** Vitest (Worker unit & API tests)

## D1 Databases & Strict Read-Only Policy

| Binding | Database | Access | Purpose |
| --- | --- | --- | --- |
| `NEXUS_DB` | `aether_nexus_db` | Read / Write | User preferences, pins, custom links, game alias links |
| `AUTH_DB` | `aether_codex_db` | Auth R/W, Codex **Read-Only** | Shared Aether Account (`users`, `refresh_tokens`) + read-only Codex library/airing |
| `ARCHIVE_DB` | `aether_archive_db` | **Read-Only** | Game guides, hubs, resources, and calendar entries |
| `CHRONICLE_DB` | `aether_chronicle_db` | **Read-Only** | Synced PC playtime & sessions |
| `TRACKER_DB` | `aether_tracker_db` | **Read-Only** (Owner-gated) | Pull history, pity groups, sync state |

> Before deploying to production, create the real Nexus database with `wrangler d1 create aether_nexus_db` and replace the placeholder `database_id` in `wrangler.toml`.

## Local Development

```bash
npm install
npm run db:init:local
npm run dev
```

- Vite frontend runs on `http://localhost:5173` and proxies `/v1/*` to `http://127.0.0.1:8789`.
- Wrangler Worker runs on `http://127.0.0.1:8789`.
- Local seeded account (for development only — never use in production):
  - **Email:** `dev@aether.local`
  - **Password:** `aether-dev-2026`

## Useful Scripts

- `npm run dev` — Start Worker (8789) + Vite (5173) concurrently
- `npm run dev:worker` — Run Cloudflare Worker locally on port 8789
- `npm run build` — Type-check (`tsc -b`) and build static assets into `dist/`
- `npm test` — Run Vitest unit & Worker API tests
- `npm run migrate:local` — Apply `NEXUS_DB` migration and local `AUTH_DB` auth mirror
- `npm run seed:local` — Seed `NEXUS_DB` with sample games, pins, and satellites
- `npm run deploy` — Build and deploy to Cloudflare Workers

## Security & Owner-Gating

- Set `JWT_SECRET` via `wrangler secret put JWT_SECRET` (matching your Aether Codex/Archive/Chronicle shared secret).
- Set `OWNER_EMAIL` in Worker vars/secrets to restrict `TRACKER_DB` pull history strictly to the owner account. When `OWNER_EMAIL` is unset, `development` mode permits local authenticated viewing while `production` fails closed (`restricted: true`).
- Never commit `.dev.vars` or `.env` files.
