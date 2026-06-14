# PortOS

A **portfolio operating system** — not a task manager. A single surface for deciding what gets focus, tracking what done looks like, seeing whether you're moving, and refining project activity into marketable content.

**Stack:** Next.js 15 (App Router, RSC) · TypeScript · Drizzle · PostgreSQL · Anthropic Claude · MCP. Deploys on Vercel; self-host via Docker + Traefik.

> **2026-05** — content-ops (drafts, X threads, MDX blog publish) was folded in. The original FastAPI `apps/api` + Node MCP `apps/mcp` services were retired in favor of a single Next.js app.

---

## Setup

### 1. Prerequisites

- Node.js 20+
- Postgres 16 (Docker, Vercel Postgres, Neon, or local)

### 2. Configure environment

```bash
cp apps/web/.env.example apps/web/.env.local
# At minimum, set DATABASE_URL and SECRET_KEY:
openssl rand -hex 32   # paste output into SECRET_KEY=
```

Key variables (full list in `.env.example`):

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `SECRET_KEY` | JWT signing key |
| `PORTOS_USERNAME` / `PORTOS_PASSWORD` | Single-owner login + MCP bearer auth |
| `GITHUB_TOKEN` | GitHub PAT for sync, activity, and MDX publish |
| `MDX_BLOG_REPO` | `owner/name` slug of the blog repo to publish into |
| `ANTHROPIC_API_KEY` | Required for narratives and competitive scans |

### 3. Start

```bash
make up        # docker compose: postgres + web behind Traefik
make migrate   # drizzle-kit migrate
make seed      # upserts projects from apps/web/scripts/projects.json
               # (cp apps/web/scripts/projects.example.json → projects.json, then edit)
```

The web UI is at `http://portos.localhost`. The MCP endpoint is `http://portos.localhost/api/mcp`.

For local dev without Docker:

```bash
cd apps/web && npm install && npm run dev
```

---

## Views

### Focus (`/focus`)
Projects with `priority=focus`. Each card shows next action, goals, milestones, last commit staleness, tech stack, and edit affordances.

### Portfolio (`/portfolio`)
All projects grouped by tier. Filter by category. Click ✎ to edit.

### Decide (`/decide`)
Stale projects that need a Ship/Freeze/Kill decision. Each decision updates the project's priority.

### Review (`/review`)
Weekly summary: what moved, milestones completed, decisions made, what's stale, product pulse, and a focus-setter for the upcoming week.

### Drafts (`/drafts`)
Blog drafts and X threads. New draft → write MDX in a side-by-side editor → auto-split to ≤280-char tweets → publish MDX to the `MDX_BLOG_REPO` repo via GitHub Contents API and mark the X thread ready.

### Project detail (`/projects/[id]`)
Full single-project view: metadata, goals, milestones, blocked-by, scan brief, activity feed.

### Settings (`/settings`)
GitHub sync configuration and per-project last-commit refresh.

---

## MCP

`POST/GET/DELETE /api/mcp` speaks the MCP streamable-HTTP transport. Authenticates via `Authorization: Bearer <jwt>` (same JWT issued by `/api/auth/login`) or the `portos_token` cookie for browser sessions.

30 tools registered:

- **Projects/portfolio:** `portos_get_focus`, `portos_list_projects`, `portos_get_project`, `portos_update_project`, `portos_create_project`
- **Activity & review:** `portos_get_project_activity`, `portos_log_activity`, `portos_update_activity`, `portos_get_weekly_review`
- **Goals & milestones:** `portos_create_goal`, `portos_create_milestone`, `portos_complete_milestone`
- **Sync & intel:** `portos_sync_github`, `portos_enrich_project`, `portos_competitive_scan`
- **GitHub deep dive:** `portos_github_activity`, `portos_github_commit_narrative`, `portos_github_summary`, `portos_github_diff`, `portos_github_issue`, `portos_github_pr`, `portos_cross_project_activity`
- **Content-ops (drafts, X threads, blog publish):** `list_drafts`, `get_draft`, `create_draft`, `update_draft`, `generate_x_thread`, `update_x_thread`, `mark_x_ready`, `publish_blog`

### Claude Code config

```bash
claude mcp add portos --transport http --url https://your-portos-domain/api/mcp \
  --header "Authorization: Bearer $YOUR_TOKEN"
```

---

## Make targets

```bash
make up              # docker compose up -d --build
make down            # docker compose down
make logs            # follow all logs
make logs-web        # follow web logs only

make migrate         # drizzle-kit migrate
make migrate-generate # drizzle-kit generate (after schema edits)
make migrate-push    # drizzle-kit push (dev convenience)
make studio          # drizzle-kit studio (web DB inspector)
make seed            # upsert projects from scripts/projects.json

make shell-db        # psql into postgres
make dev             # cd apps/web && npm run dev
make test            # cd apps/web && npm run test
```

---

## Architecture

```
portos/
├── apps/
│   └── web/                Next.js 15 App Router app
│       ├── src/
│       │   ├── app/        Pages + Route Handlers (incl. /api/mcp)
│       │   ├── components/ React components (PortOS + DraftEditor)
│       │   ├── lib/
│       │   │   ├── db/         Drizzle schema + client
│       │   │   ├── services/   Business logic (projects, drafts, github, …)
│       │   │   ├── mcp/        MCP server factory (30 tools)
│       │   │   ├── auth.ts     JWT + AsyncLocalStorage user context
│       │   │   ├── github.ts   GitHub REST client + parsers
│       │   │   ├── narrative.ts  Commit grouping + Claude narratives
│       │   │   ├── llm.ts      Anthropic Messages API
│       │   │   ├── serialize.ts  Drizzle row → snake_case API shape
│       │   │   ├── route-helpers.ts  HttpError → NextResponse
│       │   │   └── errors.ts   HttpError + factories
│       │   └── types/api.ts    Snake_case API contract types
│       ├── drizzle/        SQL migrations (drizzle-kit)
│       ├── scripts/        seed.ts + projects.json
│       └── vitest.config.ts  Unit tests
├── docker-compose.yml      postgres + web (Traefik labels)
└── Makefile
```

**Single-user:** all data is owned by `user_id = "owner"` (the `PORTOS_USERNAME`). The schema is multi-user ready but the auth layer issues a single-owner JWT.

**Server components by default:** pages fetch via `lib/services/*` directly. Mutations use Server Actions. The `/api/*` route handlers exist to give the legacy fetch-based panels and the MCP a stable HTTP surface; both consume the same services.

**MCP runs in-process:** `/api/mcp` Route Handler instantiates the MCP server per request, authenticates the JWT, and runs the transport inside `runWithUser(userId, …)` so all `getCurrentUser()` calls in services see the bearer-token user.
