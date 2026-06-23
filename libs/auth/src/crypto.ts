import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * KMS abstraction. Phase 0 ships only the env-key provider. AWS KMS, Vault,
 * and `age` providers slot in later via the same interface.
 *
 * Encrypted format on disk (BYTEA in PG): `IV(12) || TAG(16) || CIPHERTEXT`.
 */
export interface KmsProvider {
  readonly name: string;
  encrypt(plaintext: Buffer | string): Promise<Buffer>;
  decrypt(ciphertext: Buffer): Promise<Buffer>;
}

const ALG = 'aes-256-gcm';
const IV_LEN = 12;
const TAG_LEN = 16;

export class EnvKeyKmsProvider implements KmsProvider {
  readonly name = 'env';
  private readonly key: Buffer;

  constructor(envKey: string) {
    const k = decodeEnvKey(envKey);
    if (k.length !== 32) {
      throw new Error(
        `KMS_ENV_KEY must decode to 32 bytes (got ${k.length}); generate with: openssl rand -base64 32`,
      );
    }
    this.key = k;
  }

  async encrypt(plaintext: Buffer | string): Promise<Buffer> {
    const iv = randomBytes(IV_LEN);
    const cipher = createCipheriv(ALG, this.key, iv);
    const buf = typeof plaintext === 'string' ? Buffer.from(plaintext, 'utf8') : plaintext;
    const enc = Buffer.concat([cipher.update(buf), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, enc]);
  }

  async decrypt(ciphertext: Buffer): Promise<Buffer> {
    if (ciphertext.length < IV_LEN + TAG_LEN + 1) {
      throw new Error('ciphertext too short');
    }
    const iv = ciphertext.subarray(0, IV_LEN);
    const tag = ciphertext.subarray(IV_LEN, IV_LEN + TAG_LEN);
    const enc = ciphertext.subarray(IV_LEN + TAG_LEN);
    const decipher = createDecipheriv(ALG, this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]);
  }
}

function decodeEnvKey(envKey: string): Buffer {
  if (envKey.startsWith('base64:')) {
    return Buffer.from(envKey.slice('base64:'.length), 'base64');
  }
  if (envKey.startsWith('hex:')) {
    return Buffer.from(envKey.slice('hex:'.length), 'hex');
  }
  // Fallback: treat as base64.
  return Buffer.from(envKey, 'base64');
}

export function createKmsProvider(env: NodeJS.ProcessEnv): KmsProvider {
  const provider = env.KMS_PROVIDER ?? 'env';
  switch (provider) {
    case 'env': {
      const key = env.KMS_ENV_KEY;
      if (!key) throw new Error('KMS_ENV_KEY is required when KMS_PROVIDER=env');
      return new EnvKeyKmsProvider(key);
    }
    default:
      throw new Error(`Unsupported KMS_PROVIDER: ${provider}`);
  }
}
