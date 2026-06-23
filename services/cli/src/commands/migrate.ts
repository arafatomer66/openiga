import { createDb, runMigrations, type MigrationDirection } from '@openiga/db';

export async function migrateCmd(direction: MigrationDirection): Promise<void> {
  const url = requireDbUrl();
  const db = createDb({ connectionString: url });
  try {
    await runMigrations(db, direction);
    // eslint-disable-next-line no-console
    console.log('[migrate] done');
  } finally {
    await db.destroy();
  }
}

export function requireDbUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    // eslint-disable-next-line no-console
    console.error('DATABASE_URL is required (see .env.example)');
    process.exit(1);
  }
  return url;
}
