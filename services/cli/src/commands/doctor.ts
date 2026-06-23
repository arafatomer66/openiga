import { sql } from 'kysely';
import { createDb } from '@openiga/db';
import { requireDbUrl } from './migrate.js';

export async function doctorCmd(): Promise<void> {
  const url = requireDbUrl();
  const db = createDb({ connectionString: url });
  let ok = true;
  try {
    // DB connectivity
    await sql`SELECT 1`.execute(db);
    line('PG connectivity', true);

    // Schemas
    for (const s of ['metamodel', 'core', 'auth', 'dbq']) {
      const r = await sql<{ exists: boolean }>`
        SELECT EXISTS (
          SELECT 1 FROM information_schema.schemata WHERE schema_name = ${s}
        ) AS exists
      `.execute(db);
      const present = r.rows[0]?.exists ?? false;
      line(`schema ${s}`, present);
      if (!present) ok = false;
    }

    // Migrations
    const m = await sql<{ count: string }>`
      SELECT count(*)::text AS count FROM metamodel.schema_migration
    `.execute(db);
    // eslint-disable-next-line no-console
    console.log(`  ${m.rows[0]?.count ?? '0'} migration(s) applied`);

    // Queues
    const q = await sql<{ status: string; n: string }>`
      SELECT status, count(*)::text AS n FROM dbq.task GROUP BY status
    `.execute(db);
    if (q.rows.length === 0) {
      // eslint-disable-next-line no-console
      console.log('  dbq.task: empty');
    } else {
      for (const r of q.rows) {
        // eslint-disable-next-line no-console
        console.log(`  dbq.task[${r.status}]: ${r.n}`);
      }
    }
  } catch (err) {
    ok = false;
    // eslint-disable-next-line no-console
    console.error(err);
  } finally {
    await db.destroy();
  }
  // eslint-disable-next-line no-console
  console.log(ok ? '\nAll checks passed.' : '\nDoctor found problems.');
  process.exit(ok ? 0 : 1);
}

function line(label: string, ok: boolean): void {
  // eslint-disable-next-line no-console
  console.log(`  ${ok ? '✓' : '✗'} ${label}`);
}
