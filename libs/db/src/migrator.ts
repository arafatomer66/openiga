import { createHash } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sql, type Kysely } from 'kysely';
import type { Db } from './db.js';
import type { Migration } from './migration.js';

export type MigrationDirection = 'up' | 'down';

const HERE = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(HERE, 'migrations');

async function ensureMigrationTable(db: Db): Promise<void> {
  await sql`CREATE SCHEMA IF NOT EXISTS metamodel`.execute(db);
  await sql`
    CREATE TABLE IF NOT EXISTS metamodel.schema_migration (
      id          BIGSERIAL PRIMARY KEY,
      version     TEXT NOT NULL UNIQUE,
      applied_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      checksum    TEXT NOT NULL,
      source      TEXT NOT NULL DEFAULT 'core'
    )
  `.execute(db);
}

async function loadMigrations(): Promise<Migration[]> {
  const files = (await readdir(MIGRATIONS_DIR))
    .filter((f) => /^\d{4}_.+\.(ts|js|mjs)$/.test(f))
    .sort();

  const out: Migration[] = [];
  for (const f of files) {
    const url = pathToFileURL(join(MIGRATIONS_DIR, f)).href;
    const mod = (await import(url)) as { default?: Migration };
    if (!mod.default) {
      throw new Error(`Migration ${f} has no default export`);
    }
    out.push(mod.default);
  }
  return out;
}

function checksumOf(m: Migration): string {
  return createHash('sha256').update(`${m.version}::${m.description}`).digest('hex');
}

export async function runMigrations(db: Db, direction: MigrationDirection): Promise<void> {
  await ensureMigrationTable(db);
  const all = await loadMigrations();

  const applied = await db
    .selectFrom('metamodel.schema_migration')
    .select(['version', 'checksum'])
    .execute();
  const appliedMap = new Map(applied.map((r) => [r.version, r.checksum]));

  if (direction === 'up') {
    for (const m of all) {
      if (appliedMap.has(m.version)) continue;
      // eslint-disable-next-line no-console
      console.log(`[migrate:up] ${m.version} — ${m.description}`);
      await m.up(db as Kysely<unknown>);
      await db
        .insertInto('metamodel.schema_migration')
        .values({
          version: m.version,
          checksum: checksumOf(m),
          source: 'core',
        })
        .execute();
    }
    return;
  }

  // down — roll back the most recent applied migration only.
  const last = applied.sort((a, b) => (a.version < b.version ? 1 : -1))[0];
  if (!last) {
    // eslint-disable-next-line no-console
    console.log('[migrate:down] nothing to roll back');
    return;
  }
  const m = all.find((x) => x.version === last.version);
  if (!m) throw new Error(`Cannot find migration file for applied version ${last.version}`);
  // eslint-disable-next-line no-console
  console.log(`[migrate:down] ${m.version} — ${m.description}`);
  await m.down(db as Kysely<unknown>);
  await db
    .deleteFrom('metamodel.schema_migration')
    .where('version', '=', m.version)
    .execute();
}
