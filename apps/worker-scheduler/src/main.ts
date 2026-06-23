/**
 * Scheduler worker — phase 0 skeleton.
 * Phase 3 reads core.sync_project.schedule and enqueues sync.run on JobQ.
 * Phase 4 fires attestation campaigns and SoD scans.
 * Phase 7 partitions audit/dbq tables.
 */

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  // eslint-disable-next-line no-console
  console.log('[worker-scheduler] started (phase 0 stub — no schedules registered yet)');
  await new Promise<never>(() => {
    /* park forever; nothing to do in phase 0 */
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[worker-scheduler] fatal', err);
  process.exit(1);
});
