import { Controller, Get, Inject } from '@nestjs/common';
import { sql, type Db } from '@openiga/db';
import { DB_TOKEN } from '../db/db.module.js';

@Controller('health')
export class HealthController {
  constructor(@Inject(DB_TOKEN) private readonly db: Db) {}

  @Get()
  async health(): Promise<{ status: 'ok'; db: 'up' | 'down'; uptime: number }> {
    let dbOk = true;
    try {
      await sql`SELECT 1`.execute(this.db);
    } catch {
      dbOk = false;
    }
    return {
      status: 'ok',
      db: dbOk ? 'up' : 'down',
      uptime: process.uptime(),
    };
  }
}
