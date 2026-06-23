# OpenIGA — How to use

This is the **end-user / operator** guide. If you're contributing code, see [`DEV.md`](DEV.md). For commercial-grade deployment, see [`INSTALL.md`](INSTALL.md) (coming Phase 7).

> **Status:** OpenIGA is in Phase 0. The platform boots, has authentication, an audit interceptor, a metamodel registry, and a working admin shell. Phase 1+ adds the actual day-to-day IGA features (people, roles, accounts, requests, sync). See [the roadmap](../README.md#-roadmap) for what lands when.

## Table of contents

1. [Install &amp; first run](#1-install--first-run)
2. [Logging in](#2-logging-in)
3. [What you can do today (Phase 0)](#3-what-you-can-do-today-phase-0)
4. [Daily operations](#4-daily-operations)
5. [Backups](#5-backups)
6. [Upgrades](#6-upgrades)
7. [User &amp; password management](#7-user--password-management)
8. [Configuration reference](#8-configuration-reference) — see [`CONFIGURATION.md`](CONFIGURATION.md)
9. [CLI reference](#9-cli-reference) — see [`CLI.md`](CLI.md)
10. [Troubleshooting](#10-troubleshooting) — see [`TROUBLESHOOTING.md`](TROUBLESHOOTING.md)
11. [FAQ](#11-faq) — see [`FAQ.md`](FAQ.md)

---

## 1. Install &amp; first run

### 1.1 Prerequisites

- **Node.js 18.18+** (Node 20.x recommended)
- **pnpm 9.x** — `npm install -g pnpm@9` (pnpm 11+ needs Node 22+)
- **Docker Desktop** for the local infrastructure stack (Postgres 16, MailHog, MinIO)
- **Git**

Optional but useful:
- **OpenSSL** — for generating production secrets
- **`psql`** client — for poking at the database directly

### 1.2 Get the code

```bash
git clone https://github.com/arafatomer66/openiga.git
cd openiga
pnpm install
```

This installs ~900 packages into a pnpm-hoisted `node_modules`. First install takes 1–2 minutes.

### 1.3 Configure environment

```bash
cp .env.example .env
```

Open `.env` and replace at minimum:

- **`KMS_ENV_KEY`** — generate a real 32-byte key. Run `pnpm crypto:init` and paste the printed line in.
- **`API_SESSION_SECRET`** — at least 32 random characters (used to sign cookies).
- **`OPENIGA_ADMIN_PASSWORD`** — set this if you don't want a random password generated on first seed.

Other vars (`DATABASE_URL`, `SMTP_HOST`, `S3_*`) ship with sensible local-dev defaults. See [`CONFIGURATION.md`](CONFIGURATION.md) for every variable explained.

### 1.4 Start the infrastructure stack

```bash
pnpm dev:infra
```

This spins up three containers via Docker Compose:

| Container | Port | Purpose |
|---|---:|---|
| `openiga-postgres` | **5440** | Application data (PG 16). Host port 5440 — avoids conflicts with a native Postgres on 5432. |
| `openiga-mailhog` | **8025** (UI), **1025** (SMTP) | Captures every outbound email. Useful for testing notifications. |
| `openiga-minio` | **9000** (S3 API), **9001** (Console) | S3-compatible object storage. Will store report exports &amp; transporter bundles in later phases. |

Verify they're healthy:

```bash
docker ps --format 'table {{.Names}}\t{{.Status}}' | grep openiga
```

### 1.5 Initialise the database

```bash
pnpm migrate              # applies all pending migrations
pnpm seed                 # creates bootstrap admin + registers core metamodel object types
pnpm doctor               # health check: schemas, migrations, queues
```

`pnpm seed` prints the bootstrap admin's password if `OPENIGA_ADMIN_PASSWORD` is not set in `.env`. **Copy it now** — it isn't stored anywhere else.

### 1.6 Start the apps

In two terminals:

```bash
# Terminal 1 — the API
pnpm dev:api

# Terminal 2 — the web shell
pnpm dev:web
```

Wait for both to print "listening on …", then open <http://localhost:4200>.

---

## 2. Logging in

1. Open <http://localhost:4200> in your browser.
2. Username: `admin` (or whatever you set as `OPENIGA_ADMIN_USERNAME`).
3. Password: from `pnpm seed` output, or `OPENIGA_ADMIN_PASSWORD`.
4. You'll land on `/admin/dashboard`.

The session cookie (`openiga_session`) is HTTP-only, `SameSite=Lax`, 8-hour rolling expiry. Tokens are opaque (32 bytes of CSPRNG entropy, base64url-encoded) and stored hashed in `auth.session`.

### Sign out

Click **Sign out** in the sidebar. This calls `POST /api/auth/logout`, which deletes the session row from `auth.session` and clears the cookie. The token cannot be reused.

---

## 3. What you can do today (Phase 0)

Phase 0 is the **foundation**. The full IGA experience arrives in phases 1–7. Today you can:

### 3.1 Browse the metamodel

The admin dashboard lists every registered object type. Out of the box you'll see seven:

| Object type | Table | Description |
|---|---|---|
| Person | `core.person` | Identity master record |
| OrgUnit | `core.org_unit` | Organisational unit (hierarchical) |
| Role | `core.role` | Business / IT / application role |
| Group | `core."group"` | Target-system group or entitlement |
| Account | `core.account` | Target-system account |
| TargetSystem | `core.target_system` | Connected target system |
| AuditEvent | `core.audit_event` | Append-only audit trail |

This is **the schema about the schema** — every record here drives generic CRUD endpoints, ACL checks, and (from Phase 5) the Designer UI.

### 3.2 Use the API directly

Every UI feature is mirrored by a documented REST endpoint. Examples:

```bash
# Health
curl http://localhost:3000/api/health

# Log in (saves session cookie)
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"YOUR_PASSWORD"}'

# List metamodel object types (authenticated)
curl -b cookies.txt http://localhost:3000/api/metamodel/object-types

# List columns for one type
curl -b cookies.txt http://localhost:3000/api/metamodel/object-types/<ID>/columns

# Log out
curl -b cookies.txt -X POST http://localhost:3000/api/auth/logout
```

The OpenAPI spec is generated by `@nestjs/swagger`. From Phase 1, browse it at <http://localhost:3000/api/docs>.

### 3.3 Run the test suite

```bash
pnpm -r --filter='!./apps/web-shell' run typecheck
pnpm -r run test          # unit tests (when added in Phase 1)
pnpm doctor               # live DB health check
```

### 3.4 What you can NOT do yet

- Create / edit people, roles, groups, accounts via the UI — **Phase 1**
- Request access, approve requests — **Phase 2**
- Sync to / from any target system (LDAP, AD, etc.) — **Phase 3**
- Run attestation campaigns or SoD scans — **Phase 4**
- Use the Designer to extend the schema — **Phase 5**

If you need any of these *today*, you have two options: contribute the feature (see [`CONTRIBUTING.md`](../CONTRIBUTING.md)), or use a commercial IGA. This is open source — we ship phases as fast as we can.

---

## 4. Daily operations

### 4.1 Start / stop the stack

```bash
pnpm dev:infra            # start PG / MailHog / MinIO
pnpm dev:infra:down       # stop them (data persists in named volumes)
```

To wipe everything and start fresh:

```bash
docker compose -f infra/compose/docker-compose.yml down -v
pnpm dev:infra
pnpm migrate && pnpm seed
```

### 4.2 Watch the queues

```bash
# DBQueue (intra-system cascade work)
docker exec openiga-postgres psql -U openiga -d openiga \
  -c "SELECT kind, status, count(*) FROM dbq.task GROUP BY kind, status;"

# JobQueue (pg-boss outbound work — phase 2+)
docker exec openiga-postgres psql -U openiga -d openiga \
  -c "SELECT name, state, count(*) FROM pgboss.job GROUP BY name, state;"
```

From Phase 7 the **Operations Portal** (`/ops/queues`) renders this in the browser with live updates.

### 4.3 Inspect audit events

```bash
docker exec openiga-postgres psql -U openiga -d openiga \
  -c "SELECT occurred_at, actor_id, object_type, action FROM core.audit_event ORDER BY occurred_at DESC LIMIT 50;"
```

Phase 0 emits log-only audit messages. Phase 1 wires writes into `core.audit_event` automatically via the `AuditInterceptor`.

### 4.4 Check the email outbox

Open MailHog at <http://localhost:8025>. Every email the platform sends (welcome, password reset, request approvals — all from Phase 2) lands here in dev. Phase 7 swaps to a real SMTP relay via `SMTP_HOST`.

---

## 5. Backups

OpenIGA's data lives entirely in Postgres. **One `pg_dump` is your full backup.**

```bash
# Dump the application database
docker exec openiga-postgres pg_dump -U openiga -d openiga -F c -f /tmp/openiga.dump
docker cp openiga-postgres:/tmp/openiga.dump ./openiga-$(date +%Y%m%d-%H%M%S).dump

# (Phase 7) HistoryDB
docker exec openiga-postgres pg_dump -U openiga -d openiga_history -F c -f /tmp/openiga-history.dump
```

To restore:

```bash
docker cp ./openiga-20260623-153012.dump openiga-postgres:/tmp/restore.dump
docker exec openiga-postgres pg_restore -U openiga -d openiga --clean --if-exists /tmp/restore.dump
```

Best practice in production: schedule `pg_dump` every 30 minutes to S3, plus enable WAL archiving for point-in-time recovery.

**Don't forget to back up `KMS_ENV_KEY`** — without it, encrypted columns (MFA secrets, target-system passwords) are unrecoverable.

---

## 6. Upgrades

OpenIGA upgrades are **stateless &amp; idempotent**.

```bash
git pull
pnpm install
pnpm migrate              # applies any new migrations
pnpm doctor               # confirms everything is healthy
# restart your processes (API + workers)
```

Migrations are versioned with a checksum stored in `metamodel.schema_migration`. Re-running `pnpm migrate` is safe — already-applied migrations are skipped.

**Rolling back** a migration:

```bash
pnpm exec tsx services/cli/src/main.ts migrate --direction down
```

Down-migrations are *advisory* — they exist to support local development, not production rollback. Treat production upgrades as forward-only.

---

## 7. User &amp; password management

### 7.1 Bootstrap admin

Created by `pnpm seed` with credentials from `OPENIGA_ADMIN_USERNAME` / `OPENIGA_ADMIN_PASSWORD` (or randomly generated).

### 7.2 Rotate the bootstrap admin password (today)

There is no UI yet. Use the database directly:

```bash
# 1. Generate a new hash
pnpm exec node -e "import('bcryptjs').then(b => b.default.hash(process.argv[1], 12).then(h => console.log(h)))" 'NEW_PASSWORD_HERE'

# 2. Apply it
docker exec openiga-postgres psql -U openiga -d openiga \
  -c "UPDATE auth.app_user SET password_hash='<paste hash>' WHERE username='admin';"

# 3. Invalidate active sessions for that user
docker exec openiga-postgres psql -U openiga -d openiga \
  -c "DELETE FROM auth.session WHERE user_id=(SELECT id FROM auth.app_user WHERE username='admin');"
```

From Phase 1 there will be a `/admin/profile/password` route in the web shell.

### 7.3 Add more admin users (today)

```sql
-- Connect: docker exec -it openiga-postgres psql -U openiga -d openiga
INSERT INTO auth.app_user (username, password_hash, status)
VALUES ('alice', '<bcrypt hash from step above>', 'active');
```

From Phase 1, users will be created through the People &amp; Accounts UI with role assignments.

### 7.4 Disable a user

```sql
UPDATE auth.app_user SET status='disabled' WHERE username='alice';
DELETE FROM auth.session WHERE user_id=(SELECT id FROM auth.app_user WHERE username='alice');
```

---

## 8. Configuration reference

Every environment variable, every KMS provider, every connector config: **[`CONFIGURATION.md`](CONFIGURATION.md)**.

## 9. CLI reference

Every `openiga` subcommand, flags, exit codes, examples: **[`CLI.md`](CLI.md)**.

## 10. Troubleshooting

Common errors, diagnostic flow, known platform gotchas: **[`TROUBLESHOOTING.md`](TROUBLESHOOTING.md)**.

## 11. FAQ

Why Kysely? Why not Redis? Can I run this on Kubernetes? Etc.: **[`FAQ.md`](FAQ.md)**.

---

## Getting help

- **Bug** → file an issue using the bug template
- **Feature request** → file an issue using the feature template
- **Operational question** → start a GitHub Discussion
- **Security report** → email the maintainers privately (see [`SECURITY.md`](../SECURITY.md))

OpenIGA's mission is to make IGA accessible. If something is unclear, that's a documentation bug — please file it.
