import type { Kysely } from 'kysely';

export interface Migration {
  readonly version: string;
  readonly description: string;
  up(db: Kysely<unknown>): Promise<void>;
  down(db: Kysely<unknown>): Promise<void>;
}

export function defineMigration(m: Migration): Migration {
  return m;
}
