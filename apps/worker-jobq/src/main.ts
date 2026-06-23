import PgBoss from 'pg-boss';

/**
 * JobQueue worker — phase 0 skeleton using pg-boss.
 * Outbound work: mail.send, sync.run, report.render etc.
 * Phase 2+ wires concrete job handlers.
 */

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');

  const boss = new PgBoss(url);
  boss.on('error', (err) => {
    // eslint-disable-next-line no-console
    console.error('[worker-jobq] pg-boss error', err);
  });
  await boss.start();

  // eslint-disable-next-line no-console
  console.log('[worker-jobq] started');

  await boss.work<{ to: string; subject: string }>('mail.send', async (job) => {
    // eslint-disable-next-line no-console
    console.log(`[worker-jobq] mail.send to=${job.data.to} subject=${job.data.subject}`);
    // Phase 2: actual nodemailer call against SMTP_HOST/SMTP_PORT.
  });

  const shutdown = async (): Promise<void> => {
    // eslint-disable-next-line no-console
    console.log('[worker-jobq] shutting down…');
    await boss.stop({ graceful: true });
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[worker-jobq] fatal', err);
  process.exit(1);
});
