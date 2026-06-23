#!/usr/bin/env node
import { Command } from 'commander';
import { migrateCmd } from './commands/migrate.js';
import { seedCmd } from './commands/seed.js';
import { doctorCmd } from './commands/doctor.js';
import { cryptoInitCmd } from './commands/crypto-init.js';

const program = new Command();
program
  .name('openiga')
  .description('OpenIGA — open-source IGA platform CLI')
  .version('0.0.0');

program
  .command('migrate')
  .description('Run pending database migrations')
  .option('-d, --direction <dir>', 'up | down', 'up')
  .action(async (opts: { direction: 'up' | 'down' }) => {
    await migrateCmd(opts.direction);
  });

program
  .command('seed')
  .description('Seed initial admin user and metamodel entries')
  .action(async () => {
    await seedCmd();
  });

program
  .command('doctor')
  .description('Health check: DB connectivity, schema, queues, migrations')
  .action(async () => {
    await doctorCmd();
  });

program
  .command('crypto:init')
  .description('Generate a new 32-byte KMS env key (prints base64; store as KMS_ENV_KEY)')
  .action(() => {
    cryptoInitCmd();
  });

program.parseAsync().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
