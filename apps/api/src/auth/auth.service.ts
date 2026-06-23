import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import {
  generateSessionToken,
  hashToken,
  verifyPassword,
  type SessionInfo,
} from '@openiga/auth';
import { sql, type Db } from '@openiga/db';
import { DB_TOKEN } from '../db/db.module.js';

const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8h rolling

export interface AuthenticatedUser {
  id: string;
  username: string;
  personId: string | null;
  roles: string[];
}

export interface LoginResult {
  user: AuthenticatedUser;
  session: SessionInfo;
  expiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(@Inject(DB_TOKEN) private readonly db: Db) {}

  async login(username: string, password: string): Promise<LoginResult> {
    const row = await sql<{
      id: string;
      username: string;
      password_hash: string;
      status: string;
      person_id: string | null;
    }>`
      SELECT id, username, password_hash, status, person_id
      FROM auth.app_user
      WHERE username = ${username}
    `.execute(this.db);

    const user = row.rows[0];
    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('invalid credentials');
    }
    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) throw new UnauthorizedException('invalid credentials');

    const session = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await sql`
      INSERT INTO auth.session (user_id, token_hash, expires_at)
      VALUES (${user.id}, ${session.tokenHash}, ${expiresAt})
    `.execute(this.db);

    await sql`
      UPDATE auth.app_user
      SET last_login_at = now(), failed_attempts = 0
      WHERE id = ${user.id}
    `.execute(this.db);

    return {
      user: {
        id: user.id,
        username: user.username,
        personId: user.person_id,
        roles: ['system.superuser'], // phase 0: bootstrap admin only
      },
      session,
      expiresAt,
    };
  }

  async logout(token: string): Promise<void> {
    const h = hashToken(token);
    await sql`DELETE FROM auth.session WHERE token_hash = ${h}`.execute(this.db);
  }

  async resolveSession(token: string): Promise<AuthenticatedUser | null> {
    const h = hashToken(token);
    const row = await sql<{
      id: string;
      username: string;
      person_id: string | null;
    }>`
      SELECT u.id, u.username, u.person_id
      FROM auth.session s
      JOIN auth.app_user u ON u.id = s.user_id
      WHERE s.token_hash = ${h}
        AND s.expires_at > now()
        AND u.status = 'active'
    `.execute(this.db);
    const r = row.rows[0];
    if (!r) return null;
    return {
      id: r.id,
      username: r.username,
      personId: r.person_id,
      roles: ['system.superuser'],
    };
  }
}
