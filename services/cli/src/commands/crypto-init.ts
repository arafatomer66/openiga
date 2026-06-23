import { randomBytes } from 'node:crypto';

export function cryptoInitCmd(): void {
  const key = randomBytes(32).toString('base64');
  // eslint-disable-next-line no-console
  console.log('# Add this to your .env (or your secret manager). Treat it like a master key.');
  // eslint-disable-next-line no-console
  console.log(`KMS_ENV_KEY=base64:${key}`);
}
