# Configuration reference

Every environment variable OpenIGA reads, what it does, what to set it to in dev vs prod.

OpenIGA follows the [twelve-factor app](https://12factor.net/config) approach: all config comes from the environment. In dev, drop them in `.env` (gitignored). In production, use your platform's secret manager — Kubernetes `Secret`, AWS Secrets Manager, HashiCorp Vault, etc.

## Required for any environment

| Variable | Example | Description |
|---|---|---|
| `DATABASE_URL` | `postgres://openiga:openiga@localhost:5440/openiga` | Primary application database. Required for every process (API, workers, CLI). |
| `KMS_ENV_KEY` | `base64:Qx8…` | The 32-byte master key for the `env` KMS provider. Generate with `pnpm crypto:init`. **Treat as top-secret.** |

## Required for the API process

| Variable | Default | Description |
|---|---|---|
| `API_SESSION_SECRET` | `dev-only-change-me` | Signing secret for cookie integrity. **Change in production** to a 32+ char random string. |
| `API_PORT` | `3000` | TCP port the API listens on. |
| `API_CORS_ORIGIN` | `http://localhost:4200` | Comma-separated allowed origins. Add your web-shell URL in prod. |

## Optional (sensible defaults provided)

### Database tuning

| Variable | Default | Description |
|---|---|---|
| `DATABASE_POOL_MAX` | `20` | Max PG connections per process. Tune for concurrent request volume. |
| `HISTORY_DATABASE_URL` | derived | Audit archive DB (Phase 7). When unset, history events stay in the main DB. |

### Auth &amp; sessions

| Variable | Default | Description |
|---|---|---|
| `OPENIGA_ADMIN_USERNAME` | `admin` | Bootstrap admin username (used by `pnpm seed`). |
| `OPENIGA_ADMIN_PASSWORD` | random | Bootstrap admin password. If unset, `pnpm seed` generates and prints one. |
| `SESSION_TTL_MINUTES` | `480` | Session cookie lifetime in minutes (rolling). |

### Crypto / KMS

| Variable | Default | Description |
|---|---|---|
| `KMS_PROVIDER` | `env` | One of `env` (Phase 0), `aws` (Phase 7), `vault` (Phase 7), `age` (Phase 7). |
| `KMS_ENV_KEY` | **required** when provider=env | 32-byte master key. Accepts `base64:<…>` or `hex:<…>`. |
| `KMS_AWS_KEY_ID` | — | (Phase 7) AWS KMS Key ARN when provider=aws. |
| `KMS_VAULT_PATH` | — | (Phase 7) Vault transit path when provider=vault. |

### Email (SMTP)

Used by the JobQueue worker for outbound notifications.

| Variable | Default (dev) | Description |
|---|---|---|
| `SMTP_HOST` | `localhost` | SMTP relay hostname. `localhost` works with the MailHog dev container. |
| `SMTP_PORT` | `1025` | SMTP port. (MailHog uses 1025; real relays use 25 / 465 / 587.) |
| `SMTP_USER` | — | Username if your relay requires auth. |
| `SMTP_PASS` | — | Password (use a secret manager in prod). |
| `SMTP_FROM` | `no-reply@openiga.local` | Default From: header. |
| `SMTP_SECURE` | `false` | Set to `true` for implicit TLS (port 465). STARTTLS upgrades happen automatically when offered. |

### Object storage (S3-compatible)

Will store report exports, transporter bundles, and uploaded assets from Phase 4+.

| Variable | Default (dev) | Description |
|---|---|---|
| `S3_ENDPOINT` | `http://localhost:9000` | S3 API endpoint. For real AWS S3, use the regional URL. |
| `S3_REGION` | `us-east-1` | Region. |
| `S3_ACCESS_KEY` | `openiga` | Access key. |
| `S3_SECRET_KEY` | `openiga-secret` | Secret key. |
| `S3_BUCKET` | `openiga` | Bucket name. Created automatically on first write. |
| `S3_FORCE_PATH_STYLE` | `true` | Required for MinIO; can be `false` for AWS S3. |

### Logging &amp; observability

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `production`, or `test`. Affects cookie `Secure` flag and log verbosity. |
| `LOG_LEVEL` | `info` | One of `trace`, `debug`, `info`, `warn`, `error`, `fatal`. |
| `LOG_FORMAT` | `pretty` (dev), `json` (prod) | `pretty` for human reading, `json` for log aggregators. |

### Worker tuning

| Variable | Default | Description |
|---|---|---|
| `WORKER_DBQ_POLL_MS` | `1000` | DBQueue worker poll interval. Lower = lower latency, higher PG load. |
| `WORKER_DBQ_BATCH` | `10` | Max tasks claimed per polling cycle. |
| `WORKER_JOBQ_CONCURRENCY` | `5` | Concurrent jobs per JobQueue worker process. |

---

## KMS setup in depth

### Generating a key

```bash
pnpm crypto:init
# Output:
# # Add this to your .env (or your secret manager). Treat it like a master key.
# KMS_ENV_KEY=base64:Qx8dh+vT9eK5RnP2/cJgYZmH3sM4uVWj0Ka6fNbXxYM=
```

The key must decode to **exactly 32 bytes** (256 bits). The CLI generates 32 random bytes from `crypto.randomBytes()` (CSPRNG-backed).

### Storage format on disk

Encrypted columns are stored as `BYTEA` with the layout:

```
IV(12 bytes)  ‖  AUTH_TAG(16 bytes)  ‖  CIPHERTEXT(N bytes)
```

Encryption: AES-256-GCM. Each encrypt operation generates a fresh random IV — never reuse keys across IVs.

### Rotation (Phase 7)

`openiga crypto:rotate` will:
1. Read the new key from `KMS_ENV_KEY_NEW`.
2. Re-encrypt every row in tables containing encrypted columns (`auth.mfa_factor`, `core.target_system.config` if it contains secrets, etc.) using a transaction per batch.
3. Update the live key reference.
4. Optionally delete the old key after a configurable grace period.

Until Phase 7, plan rotation manually: dump → decrypt with old key → re-encrypt with new key → restore.

### Disaster recovery

**If you lose `KMS_ENV_KEY`, all encrypted columns are permanently unrecoverable.** This is by design — the encryption is the protection.

Back it up:
- In **your password manager**, not in git.
- In **your secret manager** (Vault / AWS Secrets Manager / 1Password Business) with strict ACLs.
- In **a sealed envelope** in a physical safe for high-stakes environments.

Never email it, never paste it in chat, never commit it to any repo.

---

## Per-environment recommendations

### Development (your laptop)

- `.env` file (gitignored)
- Generated `KMS_ENV_KEY` from `pnpm crypto:init`
- Local Docker Compose stack
- `NODE_ENV=development`, `LOG_LEVEL=debug`

### Staging / TEST

- All secrets in a real secret manager (Vault / AWS Secrets Manager)
- Separate `KMS_ENV_KEY` from production
- Real SMTP relay (or a dedicated MailHog) — never use production SMTP for tests
- `NODE_ENV=production`, `LOG_LEVEL=info`

### Production

- All secrets in the secret manager, mounted as files or env vars at process start
- Dedicated `KMS_ENV_KEY` — never share with non-prod
- Real SMTP relay with throttling
- Real S3 bucket with restrictive bucket policy &amp; SSE
- Postgres with WAL archiving to S3 and ≥ 30-min pg_dump
- `NODE_ENV=production`, `LOG_LEVEL=info`, `LOG_FORMAT=json`
- Strict `API_CORS_ORIGIN` whitelist (no wildcards)
- TLS terminating in front of the API (Nginx / Envoy / cloud load balancer); cookies become `Secure` automatically when `NODE_ENV=production`

---

## Validating your configuration

`pnpm doctor` runs a battery of checks against your current environment and database. Use it as a deployment readiness gate:

```bash
DATABASE_URL=... KMS_ENV_KEY=... pnpm doctor
echo $?     # 0 = good to deploy, 1 = block deploy
```

Phase 7 will add `openiga doctor --strict` which additionally validates SMTP reachability, S3 reachability, KMS key correctness (round-trip encrypt/decrypt), and migration drift.
