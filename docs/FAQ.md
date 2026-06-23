# FAQ

## General

### Why OpenIGA? Aren't there enough IAM tools?

There are many *authentication* tools (Keycloak, Authelia, Authentik). There are very few *governance &amp; administration* tools at the open-source layer — Apache Syncope and midPoint are the main contenders, and both are excellent Java-stack projects. **OpenIGA's specific bet** is the *One Identity Manager* mental model — object metamodel, DBQueue, IT Shop, Designer, Synchronization Editor — on a modern TypeScript stack with runtime-customisable schema. If that resonates with how you think about IGA, OpenIGA is for you.

### Who is this for?

- **SMBs &amp; mid-market** companies who need real governance but can't justify six-figure commercial IGA licensing.
- **NGOs &amp; public-sector** organisations in emerging markets where commercial IGA is structurally out of reach.
- **Startups** scaling past 50 employees and discovering they need joiner / mover / leaver automation, attestation, and audit trails.
- **Consultancies** building IAM practices who want a transparent reference implementation.
- **Enterprises** evaluating commercial IGA — OpenIGA can serve as a sandbox to validate requirements before signing a commercial contract.

### Is OpenIGA production-ready?

**Not yet.** OpenIGA is in **Phase 0 — foundation**. The platform boots, has authentication, and can register metamodel object types. Day-to-day IGA functionality (people, roles, requests, sync) lands in Phases 1–3. Production-grade ops (HistoryDB, Helm, partitioning) lands in Phase 7. Watch the [roadmap](../README.md#-roadmap).

### Will OpenIGA ever be a commercial product?

The core is **Apache 2.0** and will stay open source. We may eventually offer hosted / supported tiers — but the self-hostable, fully-functional open-source version is the product, not a teaser.

### How can I support the project?

- ⭐ Star the [repo](https://github.com/arafatomer66/openiga) — it really helps with discoverability
- 🐛 File bug reports and feature requests
- 🛠 Pick a "good first issue" and send a PR
- 📣 Tell people who could use it
- 💼 Hire OpenIGA contributors for IGA consulting

---

## Technology choices

### Why Kysely and not Prisma / TypeORM / Drizzle?

The killer requirement is **Designer-driven runtime schema customisation** (Phase 5). When an admin clicks "add column" in the Designer UI, OpenIGA generates a real `ALTER TABLE` migration *at runtime*. Then:

- **Prisma** would need its schema file regenerated, the client recompiled, and the whole application redeployed. That's incompatible with how OneIM-style customisation works.
- **TypeORM** can technically handle runtime DDL via raw queries, but its inferred-type machinery fights you constantly when the schema isn't statically known.
- **Drizzle** is closer — pure query builder, no inference magic — but its types are still derived at compile time, which forces `sql\`\`` escape hatches everywhere for ext_ columns.
- **Kysely + kysely-codegen** is the sweet spot: a pure query builder backed by types **regenerated from the live PG catalog** after every migration. The `ext_*` columns become first-class typed fields automatically.

If we *didn't* have the Designer requirement, Prisma would be a fine pick. With it, Prisma is a dealbreaker.

### Why pg-boss and not Redis-based queues (BullMQ)?

Self-hosted simplicity. Adding Redis to OpenIGA's footprint doubles the "things to back up, monitor, secure, upgrade" list for every operator. pg-boss puts the JobQueue inside the same Postgres OpenIGA already needs, with very respectable throughput (5k+ jobs/sec per worker is achievable).

We deliberately abstracted the JobQueue behind an interface in `libs/jobq` — so when a customer hits a real performance ceiling, swapping in BullMQ + Redis is a contained change, not a rewrite.

### Why a hand-rolled DBQueue separate from pg-boss?

Different semantics. pg-boss is great for **outbound** work (sync to AD, send mail, render report) — independent jobs with retry semantics. The **DBQueue** is for **intra-system cascade** work (recalc role inheritance after a role assignment, propagate org changes). The two have different SLAs, different observability needs, and different ordering guarantees.

Conflating them is one of the things that makes real One Identity Manager operationally painful — we deliberately don't repeat that.

### Why PrimeNG and not Angular Material?

Material's data grid is anemic. IGA UX is grid-heavy — lists of thousands of accounts, inline edit, column chooser, virtual scrolling, export. PrimeNG's `Table`, `TreeTable`, and column virtualisation are battle-tested for exactly this. We wrap them in `libs/ui-kit` so a future swap remains contained.

### Why opaque session tokens and not JWT?

Two reasons:

1. **Revocability.** Logging out, password change, account disable — all should invalidate active sessions instantly. With JWTs that requires a denylist, which negates the main JWT benefit (stateless verification). Opaque tokens with a server lookup are just simpler.
2. **No signature secrets to rotate.** JWT signing keys are themselves a long-term secret that needs rotation infrastructure. Opaque tokens have none of that ceremony.

JWTs *are* used in OpenIGA — but only as **inputs** (consuming OIDC ID tokens from external IdPs). Internally everything is opaque.

### Why NestJS and not Express / Fastify directly / Hono?

NestJS gives us, for free: DI container, modules, decorators, OpenAPI generation, validation pipes, interceptors, guards, exception filters, and a clean structure for a large codebase. The Fastify adapter (`@nestjs/platform-fastify`) keeps performance competitive with hand-written Fastify.

For a 50-line API we'd use Fastify directly. For a 50,000-line API we'd build something like NestJS — so we may as well use the mature one.

### Why Angular and not React / Vue / Svelte?

Three reasons:

1. **Strict typing + reactive forms + i18n** are built in. For a form-heavy enterprise IGA UI, that's a big head start.
2. **Standalone components + Signals** modernised Angular into something pleasant. Modern Angular is unrecognisable from the AngularJS era.
3. **Long-term stability.** Angular has a 6-month release cadence with clear LTS lines. Enterprise IGA customers run software for years — they want a stack that's still around in 5 years.

That said, the API is framework-agnostic (REST + OpenAPI + Zod contracts). Building an alternative React shell against the same API is entirely reasonable; we'd accept it as a sister project.

---

## Operations

### Can I run OpenIGA on Kubernetes?

Yes — though we don't ship a production-grade Helm chart until Phase 7. In the meantime:

- API and worker apps each build to a Node process — wrap each in a `Dockerfile FROM node:20-alpine`.
- Web-shell builds to static files — serve from any CDN, S3 + CloudFront, or an Nginx pod.
- Postgres can be in-cluster (operator) or managed (RDS, Cloud SQL, Aiven). Same for Redis (if you swap out pg-boss).
- All config is env vars — use ConfigMaps for non-secret, Secrets for sensitive values.

### Can I run OpenIGA without Docker?

Yes. You need a Postgres 16+ instance reachable via `DATABASE_URL`, optionally a real SMTP relay, optionally an S3-compatible bucket. The Docker Compose stack is convenience for development; nothing in OpenIGA requires Docker at runtime.

### How do I back up OpenIGA?

`pg_dump` of the `openiga` database is your full application backup. The HistoryDB (Phase 7) gets its own backup. **Don't forget `KMS_ENV_KEY`** — without it, encrypted columns are unrecoverable. See [`USAGE.md` § 5](USAGE.md#5-backups).

### How do I monitor OpenIGA?

Today: `pnpm doctor` is a synchronous health check suitable for liveness probes. The API exposes `GET /api/health` for HTTP probes.

Coming in Phase 7: Prometheus metrics endpoint (`/metrics`), structured JSON logs, OpenTelemetry tracing, and an in-product Operations Portal at `/ops`.

### How do I integrate OpenIGA with my existing IdP?

OIDC SSO consumption lands in **Phase 2**. After that you'll configure an entry in `auth.oidc_provider` (or via the admin UI) pointing at Okta / Entra / Auth0 / Keycloak / Google Workspace. Claim mapping happens in `auth.oidc_provider.mapping` — JSON describing how IdP claims map to `core.person` fields.

For OpenIGA *as* an IdP (issuing tokens to external apps), that's a Phase 8+ consideration — for now use Keycloak in front for OAuth/OIDC issuance.

### Can OpenIGA replace Active Directory?

No. OpenIGA is an **IGA layer** that *governs* AD (and Entra, LDAP, SAP, etc.) — it doesn't replace them. Think of AD as a source of truth for accounts; OpenIGA tells AD who should have which accounts and groups.

### What's the data flow?

Roughly: **HR feed → OpenIGA `core.person`** (joiner/mover/leaver triggers DBQ tasks) **→ approvals via IT Shop** (Phase 2) **→ sync via worker-jobq + connectors** (Phase 3) **→ target systems** (AD, Exchange, SAP, …). The reverse flow (discovering existing accounts in target systems and reconciling them back to people) is also a sync project.

---

## Contributing

### I'm interested but don't know where to start.

Read [`CONTRIBUTING.md`](../CONTRIBUTING.md) — there's a "your first contribution" walkthrough. Then look at the issue tracker for "good first issue" labels.

### Do you accept large unsolicited PRs?

Yes, but **please file an issue first**. A 2,000-line PR that overlaps with the planned roadmap can be a heartbreaker to review and either merge or close. A 10-minute design discussion before the PR usually saves days of rework.

### Can I add a connector for &lt;my favourite system&gt;?

Yes, but the **`@openiga/connectors-sdk` interface won't stabilise until end of Phase 6**. Connectors you build now may need rewrites when the SDK locks down. If you want to forge ahead anyway, please coordinate with us — your real-world feedback shapes the SDK.

### Will you accept contributions that compete commercially with OpenIGA?

We won't merge PRs whose primary purpose is to *advertise* a commercial competitor (links, branding in core code, etc.). But we will absolutely accept code from people who work at commercial IGA vendors — open source thrives on collaboration across competitive lines.

---

## Licensing

### Why Apache 2.0 and not GPL / AGPL?

We want OpenIGA to be **usable everywhere** — including inside companies that have strict policies against copyleft. Apache 2.0 is the most permissive practical choice for enterprise adoption, while still providing patent protection.

### Can I use OpenIGA in a closed-source product?

Yes. Apache 2.0 allows that. You must include the LICENSE and NOTICE files, but you don't have to open-source your modifications.

### Can I sell consulting / support around OpenIGA?

Yes. We encourage it. If you're providing significant value, please contribute back the patches that came out of your engagements.

### Can I rebrand OpenIGA as my own product?

You can — Apache 2.0 doesn't restrict that — but please be transparent with your customers about the origin, and consider contributing improvements upstream rather than diverging permanently.
