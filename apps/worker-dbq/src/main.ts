import { hostname } from 'node:os';
import { sql } from 'kysely';
import { createDb } from '@openiga/db';

/**
 * DBQueue worker — phase 0 skeleton.
 *
 * Phase 1 will introduce concrete task handlers (role-inheritance recalc,
 * permission propagation). For now we just claim and ack tasks with a
 * generic handler that logs.
 */

const WORKER_ID = `dbq-${hostname()}-${process.pid}`;
const POLL_INTERVAL_MS = 1000;
const BATCH = 10;

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const db = createDb({ connectionString: url, poolMax: 5 });

  // eslint-disable-next-line no-console
  console.log(`[worker-dbq] started as ${WORKER_ID}`);

  let shuttingDown = false;
  const shutdown = async (): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    // eslint-disable-next-line no-console
    console.log('[worker-dbq] shutting down…');
    await db.destroy();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  while (!shuttingDown) {
    try {
      const claimed = await sql<{
        id: string;
        kind: string;
        payload: unknown;
      }>`
        WITH cte AS (
          SELECT id FROM dbq.task
          WHERE status IN ('pending','retry') AND run_at <= now()
          ORDER BY priority ASC, run_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT ${BATCH}
        )
        UPDATE dbq.task t
        SET status = 'running',
            locked_by = ${WORKER_ID},
            locked_at = now(),
            attempts = attempts + 1,
            updated_at = now()
        FROM cte
        WHERE t.id = cte.id
        RETURNING t.id, t.kind, t.payload
      `.execute(db);

      if (claimed.rows.length === 0) {
        await sleep(POLL_INTERVAL_MS);
        continue;
      }

      for (const task of claimed.rows) {
        // eslint-disable-next-line no-console
        console.log(`[worker-dbq] handling ${task.kind} id=${task.id}`);
        // Phase 1: dispatch by kind. For now mark done.
        await sql`
          UPDATE dbq.task
          SET status = 'done', updated_at = now()
          WHERE id = ${task.id}
        `.execute(db);
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[worker-dbq] loop error', err);
      await sleep(POLL_INTERVAL_MS * 5);
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[worker-dbq] fatal', err);
  process.exit(1);
});
