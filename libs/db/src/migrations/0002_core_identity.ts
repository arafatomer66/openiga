import { sql, type Kysely } from 'kysely';
import { defineMigration } from '../migration.js';

export default defineMigration({
  version: '0002_core_identity',
  description: 'Core IAM identity tables: person, org_unit, role, group, account, audit_event',

  async up(db: Kysely<unknown>): Promise<void> {
    await sql`CREATE SCHEMA IF NOT EXISTS core`.execute(db);
    await sql`CREATE SCHEMA IF NOT EXISTS auth`.execute(db);
    await sql`CREATE SCHEMA IF NOT EXISTS dbq`.execute(db);

    await sql`
      CREATE TABLE core.org_unit (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name        TEXT NOT NULL,
        parent_id   UUID NULL REFERENCES core.org_unit(id) ON DELETE SET NULL,
        type        TEXT NOT NULL DEFAULT 'department',
        attrs       JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.execute(db);
    await sql`CREATE INDEX org_unit_parent_idx ON core.org_unit(parent_id)`.execute(db);

    await sql`
      CREATE TABLE core.person (
        id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        central_account      TEXT NOT NULL UNIQUE,
        first_name           TEXT NOT NULL,
        last_name            TEXT NOT NULL,
        email                TEXT NULL,
        entry_date           DATE NULL,
        exit_date            DATE NULL,
        manager_id           UUID NULL REFERENCES core.person(id) ON DELETE SET NULL,
        primary_org_unit_id  UUID NULL REFERENCES core.org_unit(id) ON DELETE SET NULL,
        status               TEXT NOT NULL DEFAULT 'active'
                              CHECK (status IN ('active','inactive','terminated','pending')),
        attrs                JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.execute(db);
    await sql`CREATE INDEX person_org_unit_idx ON core.person(primary_org_unit_id)`.execute(db);
    await sql`CREATE INDEX person_manager_idx  ON core.person(manager_id)`.execute(db);
    await sql`CREATE INDEX person_status_idx   ON core.person(status)`.execute(db);

    await sql`
      CREATE TABLE core.role (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name        TEXT NOT NULL,
        type        TEXT NOT NULL CHECK (type IN ('business','it','application','app-role')),
        parent_id   UUID NULL REFERENCES core.role(id) ON DELETE SET NULL,
        description TEXT NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (name, type)
      )
    `.execute(db);
    await sql`CREATE INDEX role_parent_idx ON core.role(parent_id)`.execute(db);

    await sql`
      CREATE TABLE core.role_assignment (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        person_id   UUID NOT NULL REFERENCES core.person(id) ON DELETE CASCADE,
        role_id     UUID NOT NULL REFERENCES core.role(id)   ON DELETE CASCADE,
        valid_from  TIMESTAMPTZ NOT NULL DEFAULT now(),
        valid_to    TIMESTAMPTZ NULL,
        origin      TEXT NOT NULL DEFAULT 'direct'
                     CHECK (origin IN ('direct','inherited','request','sync')),
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (person_id, role_id, valid_from)
      )
    `.execute(db);
    await sql`CREATE INDEX role_assignment_person_idx ON core.role_assignment(person_id)`.execute(db);
    await sql`CREATE INDEX role_assignment_role_idx   ON core.role_assignment(role_id)`.execute(db);

    await sql`
      CREATE TABLE core.target_system (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        type          TEXT NOT NULL,
        name          TEXT NOT NULL UNIQUE,
        connector_id  TEXT NOT NULL,
        config        JSONB NOT NULL DEFAULT '{}'::jsonb,
        status        TEXT NOT NULL DEFAULT 'active',
        created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.execute(db);

    await sql`
      CREATE TABLE core."group" (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        target_system_id  UUID NOT NULL REFERENCES core.target_system(id) ON DELETE CASCADE,
        name              TEXT NOT NULL,
        dn                TEXT NULL,
        sid               TEXT NULL,
        attrs             JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (target_system_id, name)
      )
    `.execute(db);

    await sql`
      CREATE TABLE core.account (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        person_id         UUID NULL REFERENCES core.person(id) ON DELETE SET NULL,
        target_system_id  UUID NOT NULL REFERENCES core.target_system(id) ON DELETE CASCADE,
        identifier        TEXT NOT NULL,
        status            TEXT NOT NULL DEFAULT 'enabled',
        attrs             JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (target_system_id, identifier)
      )
    `.execute(db);
    await sql`CREATE INDEX account_person_idx ON core.account(person_id)`.execute(db);

    await sql`
      CREATE TABLE core.account_group (
        account_id  UUID NOT NULL REFERENCES core.account(id) ON DELETE CASCADE,
        group_id    UUID NOT NULL REFERENCES core."group"(id) ON DELETE CASCADE,
        valid_from  TIMESTAMPTZ NOT NULL DEFAULT now(),
        valid_to    TIMESTAMPTZ NULL,
        PRIMARY KEY (account_id, group_id)
      )
    `.execute(db);

    await sql`
      CREATE TABLE core.audit_event (
        id            BIGSERIAL PRIMARY KEY,
        occurred_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
        actor_id      UUID NULL,
        object_type   TEXT NOT NULL,
        object_id     TEXT NOT NULL,
        action        TEXT NOT NULL,
        before        JSONB NULL,
        after         JSONB NULL,
        request_id    TEXT NULL,
        ip            INET NULL,
        user_agent    TEXT NULL
      )
    `.execute(db);
    await sql`CREATE INDEX audit_event_occurred_idx ON core.audit_event(occurred_at DESC)`.execute(db);
    await sql`CREATE INDEX audit_event_object_idx   ON core.audit_event(object_type, object_id)`.execute(db);
    await sql`CREATE INDEX audit_event_actor_idx    ON core.audit_event(actor_id)`.execute(db);

    // ---- auth.* ----
    await sql`
      CREATE TABLE auth.app_user (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        username        TEXT NOT NULL UNIQUE,
        password_hash   TEXT NOT NULL,
        status          TEXT NOT NULL DEFAULT 'active'
                         CHECK (status IN ('active','disabled','locked','pending')),
        person_id       UUID NULL REFERENCES core.person(id) ON DELETE SET NULL,
        last_login_at   TIMESTAMPTZ NULL,
        failed_attempts INT NOT NULL DEFAULT 0,
        created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.execute(db);

    await sql`
      CREATE TABLE auth.session (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     UUID NOT NULL REFERENCES auth.app_user(id) ON DELETE CASCADE,
        token_hash  TEXT NOT NULL UNIQUE,
        expires_at  TIMESTAMPTZ NOT NULL,
        ip          INET NULL,
        user_agent  TEXT NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.execute(db);
    await sql`CREATE INDEX session_user_idx    ON auth.session(user_id)`.execute(db);
    await sql`CREATE INDEX session_expires_idx ON auth.session(expires_at)`.execute(db);

    await sql`
      CREATE TABLE auth.api_key (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     UUID NOT NULL REFERENCES auth.app_user(id) ON DELETE CASCADE,
        name        TEXT NOT NULL,
        hash        TEXT NOT NULL UNIQUE,
        scopes      TEXT[] NOT NULL DEFAULT '{}'::text[],
        expires_at  TIMESTAMPTZ NULL,
        last_used_at TIMESTAMPTZ NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.execute(db);

    await sql`
      CREATE TABLE auth.mfa_factor (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id      UUID NOT NULL REFERENCES auth.app_user(id) ON DELETE CASCADE,
        type         TEXT NOT NULL CHECK (type IN ('totp','webauthn')),
        secret_enc   BYTEA NOT NULL,
        verified_at  TIMESTAMPTZ NULL,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.execute(db);

    // ---- dbq.* ----
    await sql`
      CREATE TABLE dbq.task (
        id          BIGSERIAL PRIMARY KEY,
        kind        TEXT NOT NULL,
        payload     JSONB NOT NULL DEFAULT '{}'::jsonb,
        status      TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','running','done','failed','retry')),
        priority    INT  NOT NULL DEFAULT 100,
        run_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
        attempts    INT  NOT NULL DEFAULT 0,
        max_attempts INT NOT NULL DEFAULT 5,
        locked_by   TEXT NULL,
        locked_at   TIMESTAMPTZ NULL,
        last_error  TEXT NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.execute(db);
    await sql`
      CREATE INDEX dbq_task_due_idx ON dbq.task(status, run_at, priority)
        WHERE status IN ('pending','retry')
    `.execute(db);
  },

  async down(db: Kysely<unknown>): Promise<void> {
    await sql`DROP TABLE IF EXISTS dbq.task            CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS auth.mfa_factor     CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS auth.api_key        CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS auth.session        CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS auth.app_user       CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS core.audit_event    CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS core.account_group  CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS core.account        CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS core."group"        CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS core.target_system  CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS core.role_assignment CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS core.role           CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS core.person         CASCADE`.execute(db);
    await sql`DROP TABLE IF EXISTS core.org_unit       CASCADE`.execute(db);
  },
});
