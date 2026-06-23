#!/usr/bin/env tsx
import { createDb } from '../db.js';
import { runMigrations } from '../migrator.js';

async function main(): Promise<void> {
  const direction = (process.argv[2] ?? 'up') as 'up' | 'down' | 'status';
  const url = process.env.DATABASE_URL;
  if (!url) {
    // eslint-disable-next-line no-console
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const db = createDb({ connectionString: url });
  try {
    if (direction === 'status') {
      const rows = await db
        .selectFrom('metamodel.schema_migration')
        .select(['version', 'applied_at', 'source'])
        .orderBy('version')
        .execute();
      // eslint-disable-next-line no-console
      console.table(rows);
      return;
    }
    await runMigrations(db, direction);
  } finally {
    await db.destroy();
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
