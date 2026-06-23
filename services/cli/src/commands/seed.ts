import { randomBytes } from 'node:crypto';
import { sql } from 'kysely';
import { createDb } from '@openiga/db';
import { hashPassword } from '@openiga/auth';
import { requireDbUrl } from './migrate.js';

export async function seedCmd(): Promise<void> {
  const url = requireDbUrl();
  const db = createDb({ connectionString: url });
  try {
    // Bootstrap admin user
    const adminUsername = process.env.OPENIGA_ADMIN_USERNAME ?? 'admin';
    let adminPassword = process.env.OPENIGA_ADMIN_PASSWORD;
    let generated = false;
    if (!adminPassword) {
      adminPassword = randomBytes(12).toString('base64url');
      generated = true;
    }
    const passwordHash = await hashPassword(adminPassword);

    const existing = await sql<{ id: string }>`
      SELECT id FROM auth.app_user WHERE username = ${adminUsername}
    `.execute(db);

    if (existing.rows.length === 0) {
      await sql`
        INSERT INTO auth.app_user (username, password_hash, status)
        VALUES (${adminUsername}, ${passwordHash}, 'active')
      `.execute(db);
      // eslint-disable-next-line no-console
      console.log('[seed] bootstrap admin created:');
      // eslint-disable-next-line no-console
      console.log(`  username: ${adminUsername}`);
      if (generated) {
        // eslint-disable-next-line no-console
        console.log(`  password: ${adminPassword}    <-- copy now; not stored anywhere else`);
      } else {
        // eslint-disable-next-line no-console
        console.log('  password: (from OPENIGA_ADMIN_PASSWORD env)');
      }
    } else {
      // eslint-disable-next-line no-console
      console.log(`[seed] admin user "${adminUsername}" already exists; skipping`);
    }

    // Seed core metamodel object types
    const coreTypes = [
      { name: 'Person',       table: 'core.person',        desc: 'Identity master record' },
      { name: 'OrgUnit',      table: 'core.org_unit',      desc: 'Organizational unit' },
      { name: 'Role',         table: 'core.role',          desc: 'Business / IT role' },
      { name: 'Group',        table: 'core."group"',       desc: 'Target-system group / entitlement' },
      { name: 'Account',      table: 'core.account',       desc: 'Target-system account' },
      { name: 'TargetSystem', table: 'core.target_system', desc: 'Connected target system' },
      { name: 'AuditEvent',   table: 'core.audit_event',   desc: 'Append-only audit trail' },
    ];
    for (const t of coreTypes) {
      await sql`
        INSERT INTO metamodel.object_type (name, table_name, description, is_user_extensible)
        VALUES (${t.name}, ${t.table}, ${t.desc}, true)
        ON CONFLICT (name) DO NOTHING
      `.execute(db);
    }
    // eslint-disable-next-line no-console
    console.log(`[seed] registered ${coreTypes.length} core object types`);
  } finally {
    await db.destroy();
  }
}
