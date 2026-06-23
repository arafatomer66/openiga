# OpenIGA — developer runbook

## Prerequisites

- Node.js 18.18+ (20.x recommended; pin in `.nvmrc`)
- pnpm 9.x (`npm i -g pnpm@9` if Node 18; pnpm 10/11 require Node 22)
- Docker Desktop (for the infra compose stack)
- Git

## First-time setup

```powershell
cd C:\Users\User\openiga
pnpm install
cp .env.example .env

# (Optional but recommended) generate a real KMS env key
pnpm crypto:init
# Copy the printed KMS_ENV_KEY line into your .env
```

## Start the infra stack

```powershell
pnpm dev:infra
# Brings up:
#   postgres   localhost:5432  (user/pw/db: openiga/openiga/openiga)
#   mailhog    localhost:8025  (web UI for captured mails) / :1025 SMTP
#   minio      localhost:9001  (console — user/pw: openiga/openiga-secret) / :9000 S3
```

Health-check Postgres is ready before continuing:

```powershell
docker exec openiga-postgres pg_isready -U openiga -d openiga
```

## Run migrations + seed

```powershell
pnpm migrate          # runs 0001_metamodel, 0002_core_identity
pnpm seed             # creates bootstrap admin + registers metamodel object types
pnpm doctor           # verify everything: schemas, migrations, queues
```

The seed prints the bootstrap admin's generated password if `OPENIGA_ADMIN_PASSWORD` was not set. Copy it; it is not stored anywhere else.

## Start the apps

In separate terminals:

```powershell
# Terminal 1 — API (NestJS + Fastify, port 3000)
pnpm dev:api

# Terminal 2 — Web shell (Angular dev server, port 4200)
pnpm dev:web

# Terminal 3 (optional) — DBQ worker
pnpm --filter @openiga/worker-dbq dev

# Terminal 4 (optional) — JobQ worker
pnpm --filter @openiga/worker-jobq dev
```

Open http://localhost:4200, log in with the admin from `pnpm seed`. The dashboard lists the registered metamodel object types — that's the phase 0 end-to-end smoke.

## Typechecks / build / tests

```powershell
pnpm -r --filter='!./apps/web-shell' run typecheck    # all Node packages
pnpm --filter @openiga/web-shell typecheck            # Angular
pnpm -r run build                                     # production builds
```

## Useful CLI commands

```powershell
pnpm migrate                       # run pending migrations
pnpm seed                          # idempotent: safe to re-run
pnpm doctor                        # health check
pnpm crypto:init                   # print a fresh KMS_ENV_KEY
tsx services/cli/src/main.ts --help  # full CLI help
```

## Reset everything

```powershell
docker compose -f infra/compose/docker-compose.yml down -v   # drops PG volume
pnpm install
pnpm dev:infra
pnpm migrate && pnpm seed
```

## Project conventions

- **ESM only** — every package is `"type": "module"`. Import paths in TS source end in `.js` (Node ESM resolver requirement).
- **No `rootDir`** in lib tsconfigs — path-mapped sibling imports conflict with it. Each lib uses `noEmit: true`; emission happens through `tsc` at the app level or via Vite/Angular CLI.
- **Kysely, not Prisma** — chosen because Designer (phase 5) needs runtime-driven schema changes. Re-run `kysely-codegen` (phase 1+) after every migration.
- **DBQ vs JobQ** — DBQ is intra-system cascade work (PG-only, `LISTEN/NOTIFY` + `SKIP LOCKED`). JobQ is outbound (pg-boss). Don't conflate them.
- **Audit on every mutation** — wired through `AuditInterceptor`. Phase 0 is log-only; phase 1 writes to `core.audit_event`.

## Phase 0 acceptance checklist

- [x] `pnpm install` clean
- [x] `pnpm typecheck` green across all Node packages
- [x] `pnpm dev:infra` brings up healthy PG + MailHog + MinIO
- [x] `pnpm migrate` applies 0001 + 0002 successfully
- [x] `pnpm seed` creates admin + 7 metamodel object types
- [x] `pnpm doctor` reports all checks pass
- [x] API boots; `GET /api/health` returns 200 with `db: up`
- [x] `POST /api/auth/login` with seeded admin returns a session cookie
- [x] `GET /api/metamodel/object-types` (authenticated) returns all 7 object types
- [ ] `pnpm dev:web` loads at :4200; login succeeds; dashboard shows the 7 object types

Last box (browser smoke) is left for the user to run interactively — the rest were validated end-to-end during scaffold.

## Known local-environment gotchas captured during phase 0

- A native **Postgres 13 Windows service** can occupy port 5432 and intercept Docker forwards (auth_failed despite correct creds). OpenIGA's compose file binds host port **5440** to avoid this.
- **Node 18 + pnpm 11** is incompatible. Use **pnpm 9.x** on Node 18 (`npm i -g pnpm@9`) or upgrade to Node 22.
- **tsx 4.22+ uses `Array.prototype.toReversed()`** which Node 18 lacks. Workspace pins **tsx 4.16.2**.
- **NestJS DI under tsx/esbuild** doesn't always emit `design:paramtypes` metadata reliably. Constructor injections use explicit `@Inject(SomeClass)` decorators rather than relying on metadata.
- **Native `bcrypt`** needs MSVC Build Tools on Windows. We use **`bcryptjs`** instead — pure JS, no native build.
