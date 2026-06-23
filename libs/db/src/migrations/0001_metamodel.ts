import { sql, type Kysely } from 'kysely';
import { defineMigration } from '../migration.js';

export default defineMigration({
  version: '0001_metamodel',
  description: 'Create metamodel.* tables — the schema about the schema',

  async up(db: Kysely<unknown>): Promise<void> {
    await sql`CREATE SCHEMA IF NOT EXISTS metamodel`.execute(db);
    await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`.execute(db);

    await sql`
      CREATE TABLE metamodel.object_type (
        id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name                TEXT NOT NULL UNIQUE,
        table_name          TEXT NOT NULL UNIQUE,
        base_type_id        UUID NULL REFERENCES metamodel.object_type(id) ON DELETE SET NULL,
        is_user_extensible  BOOLEAN NOT NULL DEFAULT true,
        description         TEXT NULL,
        created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.execute(db);

    await sql`
      CREATE TABLE metamodel.object_column (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        object_type_id  UUID NOT NULL REFERENCES metamodel.object_type(id) ON DELETE CASCADE,
        name            TEXT NOT NULL,
        sql_type        TEXT NOT NULL,
        is_nullable     BOOLEAN NOT NULL DEFAULT true,
        is_pk           BOOLEAN NOT NULL DEFAULT false,
        is_custom       BOOLEAN NOT NULL DEFAULT false,
        display_name    TEXT NULL,
        i18n_key        TEXT NULL,
        formula         TEXT NULL,
        default_expr    TEXT NULL,
        created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (object_type_id, name)
      )
    `.execute(db);

    await sql`
      CREATE TABLE metamodel.object_index (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        object_type_id  UUID NOT NULL REFERENCES metamodel.object_type(id) ON DELETE CASCADE,
        name            TEXT NOT NULL,
        columns         TEXT[] NOT NULL,
        is_unique       BOOLEAN NOT NULL DEFAULT false,
        UNIQUE (object_type_id, name)
      )
    `.execute(db);

    await sql`
      CREATE TABLE metamodel.object_fk (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        from_type_id    UUID NOT NULL REFERENCES metamodel.object_type(id) ON DELETE CASCADE,
        to_type_id      UUID NOT NULL REFERENCES metamodel.object_type(id) ON DELETE RESTRICT,
        from_columns    TEXT[] NOT NULL,
        to_columns      TEXT[] NOT NULL,
        on_delete       TEXT NOT NULL DEFAULT 'no action'
                         CHECK (on_delete IN ('cascade','set null','restrict','no action')),
        on_update       TEXT NOT NULL DEFAULT 'no action'
                         CHECK (on_update IN ('cascade','set null','restrict','no action'))
      )
    `.execute(db);

    await sql`
      CREATE TABLE metamodel.object_acl (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        object_type_id  UUID NOT NULL REFERENCES metamodel.object_type(id) ON DELETE CASCADE,
        column_id       UUID NULL REFERENCES metamodel.object_column(id) ON DELETE CASCADE,
        role_name       TEXT NOT NULL,
        permission      TEXT NOT NULL CHECK (permission IN ('read','write','create','delete')),
        predicate       TEXT NULL,
        UNIQUE (object_type_id, column_id, role_name, permission)
      )
    `.execute(db);

    await sql`
      CREATE TABLE metamodel.script (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        object_type_id  UUID NOT NULL REFERENCES metamodel.object_type(id) ON DELETE CASCADE,
        event           TEXT NOT NULL,
        language        TEXT NOT NULL DEFAULT 'typescript' CHECK (language IN ('typescript')),
        source_ts       TEXT NOT NULL,
        is_compiled     BOOLEAN NOT NULL DEFAULT false,
        UNIQUE (object_type_id, event)
      )
    `.execute(db);

    // updated_at trigger on object_type
    await sql`
      CREATE OR REPLACE FUNCTION metamodel.touch_updated_at() RETURNS trigger AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `.execute(db);

    await sql`
      CREATE TRIGGER object_type_touch
        BEFORE UPDATE ON metamodel.object_type
        FOR EACH ROW EXECUTE FUNCTION metamodel.touch_updated_at()
    `.execute(db);
  },

  async down(db: Kysely<unknown>): Promise<void> {
    await sql`DROP TRIGGER IF EXISTS object_type_touch ON metamodel.object_type`.execute(db);
    await sql`DROP FUNCTION IF EXISTS metamodel.touch_updated_at()`.execute(db);
    await sql`DROP TABLE IF EXISTS metamodel.script        CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS metamodel.object_acl    CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS metamodel.object_fk     CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS metamodel.object_index  CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS metamodel.object_column CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS metamodel.object_type   CASCADE`.execute(db);
  },
});
