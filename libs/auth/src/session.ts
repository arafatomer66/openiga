import { createHash, randomBytes } from 'node:crypto';

export interface SessionInfo {
  /** Opaque token sent to the client as a cookie. */
  token: string;
  /** SHA-256 of `token`, stored in `auth.session.token_hash`. */
  tokenHash: string;
}

/**
 * Opaque session tokens — 32 bytes of CSPRNG entropy, base64url encoded.
 * Stored hashed in the DB so a DB compromise alone can't replay sessions.
 */
export function generateSessionToken(): SessionInfo {
  const raw = randomBytes(32);
  const token = raw.toString('base64url');
  const tokenHash = hashToken(token);
  return { token, tokenHash };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
