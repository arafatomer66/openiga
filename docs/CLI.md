# `openiga` CLI reference

The `openiga` CLI is the operator's swiss-army knife. It handles everything from first-time database initialisation to day-to-day diagnostics.

## Invoking the CLI

During development (no build needed):

```bash
# Via pnpm scripts (recommended)
pnpm migrate
pnpm seed
pnpm doctor
pnpm crypto:init

# Or directly via tsx
pnpm exec tsx services/cli/src/main.ts <command> [options]
```

After build:

```bash
pnpm --filter @openiga/cli build
node services/cli/dist/main.js <command> [options]
```

Or install globally (Phase 7 — once we ship a published npm package):

```bash
npm install -g @openiga/cli
openiga <command> [options]
```

## Global options

| Option | Description |
|---|---|
| `--help`, `-h` | Show help for the CLI or a specific command |
| `--version`, `-V` | Print the CLI version |

All commands respect the standard environment variables — see [`CONFIGURATION.md`](CONFIGURATION.md).

---

## Commands

### `openiga migrate`

Apply pending database migrations.

```bash
pnpm migrate
pnpm exec tsx services/cli/src/main.ts migrate --direction up
pnpm exec tsx services/cli/src/main.ts migrate --direction down
```

**Options**

| Option | Default | Description |
|---|---|---|
| `--direction <dir>`, `-d <dir>` | `up` | `up` applies pending migrations; `down` rolls back the most recent applied migration |

**Behaviour**

- Idempotent — already-applied migrations are skipped.
- Each migration's checksum (hash of `version + description`) is recorded in `metamodel.schema_migration`. Tampering with a migration file after it has been applied is detected.
- `down` rolls back **one** migration at a time. Down-migrations are advisory; treat production as forward-only.

**Exit codes**

| Code | Meaning |
|---:|---|
| 0 | Success |
| 1 | DB connectivity, migration error, or `DATABASE_URL` missing |

---

### `openiga seed`

Create the bootstrap admin user and register the core metamodel object types.

```bash
pnpm seed
```

**Environment**

| Variable | Default | Description |
|---|---|---|
| `OPENIGA_ADMIN_USERNAME` | `admin` | Bootstrap admin username |
| `OPENIGA_ADMIN_PASSWORD` | randomly generated | Bootstrap admin password. **Printed exactly once** if random — copy it. |

**Behaviour**

- Safe to re-run. The admin row is `INSERT … ON CONFLICT DO NOTHING` keyed on `username`. Metamodel object-type seeds are likewise idempotent.
- Does **not** overwrite an existing admin's password.
- Registers 7 core object types: Person, OrgUnit, Role, Group, Account, TargetSystem, AuditEvent.

**Output example**

```
[seed] bootstrap admin created:
  username: admin
  password: kRzM9Lq2nF4w     <-- copy now; not stored anywhere else
[seed] registered 7 core object types
```

---

### `openiga doctor`

Health-check the platform: connectivity, schemas, migrations, queues.

```bash
pnpm doctor
```

**Output example**

```
  ✓ PG connectivity
  ✓ schema metamodel
  ✓ schema core
  ✓ schema auth
  ✓ schema dbq
  2 migration(s) applied
  dbq.task: empty

All checks passed.
```

**Exit codes**

| Code | Meaning |
|---:|---|
| 0 | All checks passed |
| 1 | At least one check failed |

Use this as a readiness probe in Kubernetes (Phase 7's Helm chart wires it as a startup probe).

---

### `openiga crypto:init`

Generate a fresh 32-byte KMS master key, printed as a base64-encoded line suitable for `.env`.

```bash
pnpm crypto:init
```

**Output example**

```
# Add this to your .env (or your secret manager). Treat it like a master key.
KMS_ENV_KEY=base64:Qx8dh+vT9eK5RnP2/cJgYZmH3sM4uVWj0Ka6fNbXxYM=
```

**When to run this**

- First-time setup
- Onboarding a new environment (DEV, TEST, PROD each get their own key)
- Key rotation (Phase 7 will add `crypto:rotate` to re-encrypt existing ciphertext under the new key)

**⚠️  Critical**

- Treat the printed key like a database password.
- Losing this key makes encrypted columns (MFA secrets, target-system credentials, OIDC client secrets) **permanently unrecoverable**. Back it up in your secret manager.

---

## Planned commands

The following commands appear in the roadmap and will land in their respective phases:

| Command | Phase | Purpose |
|---|:---:|---|
| `openiga init` | 0 (planned) | Interactive first-run wizard: generates `.env`, runs `migrate` + `seed` |
| `openiga load <bundle>` | 5 | Software Loader — ingest connector packages, scripts, mail templates |
| `openiga transport export <path>` | 5 | Package a customisation bundle (metamodel diff + scripts + processes) |
| `openiga transport import <path>` | 5 | Apply a customisation bundle (DEV → TEST → PROD) |
| `openiga crypto:rotate` | 7 | Rotate the KMS key and re-encrypt all ciphertext |
| `openiga user create` | 1 | Create a user from the CLI (useful when the UI isn't usable) |
| `openiga user passwd <username>` | 1 | Force-reset a user's password |
| `openiga sync run <project>` | 3 | Trigger a sync project run ad-hoc |
| `openiga report export <id> --format csv` | 4 | Render a report from the CLI |

If you'd like to drive any of these forward, see [`CONTRIBUTING.md`](../CONTRIBUTING.md).

---

## Environment quick reference

Most CLI commands need at minimum:

```bash
DATABASE_URL=postgres://openiga:openiga@localhost:5440/openiga
```

For commands that touch encrypted data:

```bash
KMS_PROVIDER=env
KMS_ENV_KEY=base64:<your 32-byte key>
```

Full reference: [`CONFIGURATION.md`](CONFIGURATION.md).
