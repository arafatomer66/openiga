import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { Database } from './schema.js';

export type Db = Kysely<Database>;

export interface DbConfig {
  connectionString: string;
  poolMax?: number;
}

export function createDb(cfg: DbConfig): Db {
  const pool = new pg.Pool({
    connectionString: cfg.connectionString,
    max: cfg.poolMax ?? 20,
  });
  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
  });
}
