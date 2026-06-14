.PHONY: up down logs logs-web migrate migrate-generate migrate-push studio seed shell-db dev test

# ── Docker (self-host) ──────────────────────────────────────────────────────

up:
	docker compose up -d --build

down:
	docker compose down

logs:
	docker compose logs -f

logs-web:
	docker compose logs -f web

# ── Database (Drizzle) ──────────────────────────────────────────────────────

migrate:
	cd apps/web && npm run db:migrate

migrate-generate:
	cd apps/web && npm run db:generate

migrate-push:
	cd apps/web && npm run db:push

studio:
	cd apps/web && npm run db:studio

seed:
	cd apps/web && npm run db:seed

# ── Shell access ────────────────────────────────────────────────────────────

shell-db:
	docker compose exec postgres psql -U $${POSTGRES_USER:-portos} -d $${POSTGRES_DB:-portos}

# ── Local dev (no Docker) ───────────────────────────────────────────────────

dev:
	cd apps/web && npm run dev

test:
	cd apps/web && npm run test
