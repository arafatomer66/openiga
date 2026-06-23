# Troubleshooting

Common errors, what they actually mean, and how to fix them.

## Quick diagnosis

When something breaks, run these three commands first:

```bash
pnpm doctor                                  # DB schemas, migrations, queues
docker ps --format 'table {{.Names}}\t{{.Status}}'   # are containers healthy?
docker logs openiga-postgres --tail 30       # did PG complain about anything?
```

90% of issues are in the output of those three.

---

## Installation &amp; setup

### `ERROR: This version of pnpm requires at least Node.js v22.13`

You have Node 18 but installed pnpm 11+. pnpm 11 dropped Node 18 support.

**Fix:** downgrade pnpm to v9, which supports Node 18.

```bash
npm install -g pnpm@9
pnpm --version    # should print 9.x
```

Or upgrade Node to 20.x / 22.x and use the latest pnpm.

### `gyp ERR! stack Error: Could not find any Visual Studio installation to use`

A native module (often `nice-napi`, `bcrypt`, or `node-rfc`) is trying to compile against MSVC, which isn't installed.

**Fix in OpenIGA itself:** we deliberately avoid native modules in core. If you see this with a connector, that connector's README will tell you how to provision the build toolchain (or use the prebuilt binary).

**Fix for transitive deps:** these are usually optional native modules. The install completes anyway — look for `Done in 1m 0.4s using pnpm` at the bottom. If it's there, you're fine.

### `Cannot find module 'tsx'` when running `pnpm migrate`

Your `node_modules` is stale or `tsx` failed to install.

**Fix:**

```bash
rm -rf node_modules
pnpm install --no-frozen-lockfile
```

### Long-path errors on Windows (e.g. `path too long`)

Windows defaults to a 260-character path limit, which pnpm's nested `node_modules/.pnpm/...` directories can exceed.

**Fix:** enable long paths.

```powershell
# As Administrator
Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" `
  -Name "LongPathsEnabled" -Value 1
# Restart your shell
```

Also enable in git:

```bash
git config --global core.longpaths true
```

---

## Database

### `auth_failed` / `password authentication failed for user "openiga"`

The most common cause on Windows: a **native Postgres service** (often v13 from a previous installer) is listening on port 5432 and Docker's port forward is being shadowed.

**Diagnose:**

```powershell
netstat -ano | findstr ":5432"
```

If you see two listeners (PID for `postgres.exe` and PID for Docker), that's the conflict.

**Fix:** OpenIGA's compose binds to **host port 5440** to avoid this. Make sure your `.env` matches:

```
DATABASE_URL=postgres://openiga:openiga@localhost:5440/openiga
```

If you really want to use 5432, stop the native service first:

```powershell
# As Administrator
Stop-Service postgresql-x64-13   # adjust to your version
```

### `relation "metamodel.object_type" does not exist`

You haven't applied migrations.

**Fix:**

```bash
pnpm migrate
```

### `pnpm doctor` reports `schema X: ✗`

A migration was rolled back, or you connected to the wrong database. Check `DATABASE_URL`, then:

```bash
pnpm migrate
pnpm doctor
```

### `EADDRINUSE: address already in use 0.0.0.0:3000`

The API is already running. Either it didn't shut down cleanly, or another process is using 3000.

**Fix:**

```bash
# Find &amp; kill it
# Windows:
netstat -ano | findstr ":3000"
taskkill /F /PID <PID>

# macOS/Linux:
lsof -i :3000
kill -9 <PID>
```

Or change `API_PORT` in your `.env`.

### Postgres container restarts in a loop

```bash
docker logs openiga-postgres --tail 50
```

Most common causes:
- **Disk full** — `docker system df`, then `docker system prune -a --volumes` (⚠️ destroys all volumes; back up first).
- **Permission error on the volume** — usually after a corrupted shutdown. Recreate the volume:
  ```bash
  docker compose -f infra/compose/docker-compose.yml down -v
  pnpm dev:infra
  pnpm migrate &amp;&amp; pnpm seed
  ```

---

## API process

### NestJS logs `Cannot read properties of undefined (reading 'login')` (or similar)

Dependency injection isn't resolving the service into the controller.

**Cause:** the TypeScript transformer (esbuild via tsx) didn't emit `design:paramtypes` metadata for that constructor. OpenIGA works around this by using **explicit `@Inject(ServiceClass)`** decorators on constructor parameters.

**Fix in your contribution:** if you add a new controller / service, decorate the param explicitly:

```ts
@Controller('foo')
export class FooController {
  constructor(@Inject(FooService) private readonly foo: FooService) {}
}
```

Don't rely on implicit metadata for DI — even when it works locally, it can break under different Node / tsx / esbuild combinations.

### `The "class-validator" package is missing`

You added `app.useGlobalPipes(new ValidationPipe(…))` to `apps/api/src/main.ts`.

OpenIGA does NOT use `class-validator` — payload validation goes through **Zod** schemas from `@openiga/api-contracts`. Remove the `ValidationPipe` and validate in the controller using the schema's `safeParse`.

### `tsx: TypeError: ... toReversed is not a function`

You're running tsx 4.22+ on Node 18. `Array.prototype.toReversed()` was added in Node 20.

**Fix:** the workspace pins `tsx@4.16.2` precisely for this reason. Reinstall:

```bash
rm -rf node_modules
pnpm install
```

If you've upgraded `tsx` deliberately, also upgrade Node to ≥ 20.

---

## Web shell (Angular)

### `ng serve` fails with `Could not find @angular-devkit/build-angular`

`pnpm install` didn't complete for the `web-shell` package.

**Fix:**

```bash
pnpm --filter @openiga/web-shell install
```

### CORS errors in the browser console

The API rejected the origin. Check `API_CORS_ORIGIN` in your `.env`:

```
API_CORS_ORIGIN=http://localhost:4200
```

Restart the API after changing it.

### Login succeeds but subsequent API calls return 401

The session cookie isn't being sent. The `credentialsInterceptor` in `apps/web-shell/src/app/auth/credentials.interceptor.ts` adds `withCredentials: true` — make sure it's registered in `main.ts` (it ships wired up by default).

If you're hitting the API on a different origin from the web-shell (e.g. API on `api.example.com`, web on `app.example.com`), the cookie needs `SameSite=None; Secure` and the API needs to whitelist the origin explicitly — wildcards don't work with credentials.

---

## Worker processes

### `worker-jobq` exits immediately with `pg-boss: relation "pgboss.version" does not exist`

pg-boss creates its own schema on first start. This usually means it can't reach the database or doesn't have permission to create schemas.

**Fix:** confirm `DATABASE_URL` reaches a PG you have superuser-like privileges on. The default compose user `openiga` is the database owner and can create schemas.

### DBQ tasks stay in `running` forever

A worker crashed mid-task without releasing the lock.

**Diagnose:**

```sql
SELECT id, kind, locked_by, locked_at, attempts FROM dbq.task WHERE status='running';
```

**Fix (manual, until Phase 7 adds it to the Ops UI):**

```sql
UPDATE dbq.task
SET status='retry', locked_by=NULL, locked_at=NULL
WHERE status='running' AND locked_at &lt; now() - interval '5 minutes';
```

---

## Performance

### API requests are slow

```bash
# 1. Is PG the bottleneck?
docker exec openiga-postgres psql -U openiga -d openiga \
  -c "SELECT query, calls, total_exec_time/1000 AS total_s FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;"

# 2. Is the pool exhausted?
docker exec openiga-postgres psql -U openiga -d openiga \
  -c "SELECT state, count(*) FROM pg_stat_activity GROUP BY state;"
```

If `active` connections == `DATABASE_POOL_MAX`, bump the pool or shorten transactions.

### Web-shell is slow to load

```bash
# Production build (no source maps, full minification)
pnpm --filter @openiga/web-shell build
ls -lh apps/web-shell/dist/browser/
```

If the main bundle is &gt; 1 MB, audit imports in `apps/web-shell/src/app/**` — lazy-load modules per route (which is already the default for `/admin`, `/shop`, etc.).

---

## Still stuck?

1. Run `pnpm doctor &gt; doctor.txt 2&gt;&amp;1`
2. Run `docker logs openiga-postgres --tail 200 &gt; postgres.txt 2&gt;&amp;1`
3. Run `node --version &amp;&amp; pnpm --version &amp;&amp; docker --version &gt; versions.txt`
4. Open an issue with all three files attached.

OpenIGA's mission is to make IGA accessible — if you hit a wall, that's a documentation bug, please tell us.
