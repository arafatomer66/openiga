# Contributing to OpenIGA

Thanks for considering a contribution! OpenIGA is in Phase 0 / Phase 1 — there is *a lot* to do and almost every area is open. This document tells you how to get from a fresh clone to a merged PR in under 30 minutes.

## Code of conduct

Be kind. Disagree with ideas, not with people. Issues or behaviour that violate this rule will be addressed promptly — please email the maintainers privately first.

## Your first contribution

```bash
git clone https://github.com/arafatomer66/openiga.git
cd openiga
pnpm install
cp .env.example .env
pnpm crypto:init   # paste the printed KMS_ENV_KEY into .env
pnpm dev:infra     # Postgres 16 + MailHog + MinIO via docker compose
pnpm migrate
pnpm seed          # prints bootstrap admin password — copy it
pnpm dev:api       # in terminal 1
pnpm dev:web       # in terminal 2
```

If `pnpm dev:api` boots and you can log in at <http://localhost:4200>, your environment is healthy.

Pick a "good first issue" from the issue tracker — those are scoped to under a day's work and have clear acceptance criteria.

## Branching &amp; PR flow

- Branch from `main`: `git checkout -b yourname/short-description`
- Commit messages: imperative mood, ≤72-char subject line. Optional body explains the *why*.
- Open a draft PR early — feedback while it's still cheap to change.
- Mark "ready for review" once `pnpm typecheck` and `pnpm -r run test` are green locally.
- One PR per logical change. If you find yourself touching unrelated things, split it.

## Local checks

```bash
# Type-check everything (Node packages)
pnpm -r --filter='!./apps/web-shell' run typecheck

# Type-check Angular
pnpm --filter @openiga/web-shell typecheck

# Run all tests
pnpm -r run test

# End-to-end DB smoke (requires running compose)
pnpm doctor
```

CI runs the same checks on every PR.

## Design principles

These guide what gets accepted:

1. **Architecture &gt; quick wins.** OpenIGA's design (object metamodel, DBQ vs JobQ split, `ext_*` columns, opaque tokens, etc.) is intentional. If a PR works around the architecture instead of through it, expect a request for changes — not because the PR is wrong, but because shortcuts compound.
2. **Default-deny security.** Every new endpoint goes through the ACL evaluator. Every mutation goes through the audit interceptor. No exceptions without an issue first.
3. **No silent metadata.** If a column, FK, or index is added, it lands in `metamodel.*` alongside the real DDL. The Designer (phase 5) depends on this.
4. **Self-hosted simplicity.** Adding a new infrastructure dependency (Redis, Kafka, Elastic, …) needs a justification in the PR description. PG + maybe MinIO is the baseline.
5. **Multilingual from the start.** All user-visible strings go through `@angular/localize`. Hard-coded English is treated as a bug.

## What we need most right now (Phase 1)

- `core.person` + `core.role_assignment` repository &amp; service layer
- Admin UI: People grid (PrimeNG Table) with filter / sort / column chooser
- Audit interceptor wiring to `core.audit_event` (currently log-only)
- First DBQ task type: role-inheritance recalc
- E2E tests for `POST /api/auth/login` happy + sad paths
- Documentation for the metamodel — how an end user mentally maps "object type" to "table"

## What we will NOT accept right now

- A new ORM. We picked Kysely deliberately — see the README and `docs/DEV.md` for why.
- Switching from PG-only queues to Redis without a perf benchmark showing the need.
- Connectors before the SDK stabilises (target: end of Phase 6).
- Large refactors in Phase 0 — the foundation needs to settle before we rearrange it.

## Questions?

Open a GitHub Discussion or tag a maintainer in an issue. Don't sit on a question for days.

Welcome aboard. 🙌
