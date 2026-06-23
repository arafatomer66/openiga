import { Global, Module, OnModuleDestroy, type Provider } from '@nestjs/common';
import { createDb, type Db } from '@openiga/db';

export const DB_TOKEN = Symbol('OPENIGA_DB');

const dbProvider: Provider = {
  provide: DB_TOKEN,
  useFactory: (): Db => {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is required');
    return createDb({
      connectionString: url,
      poolMax: Number(process.env.DATABASE_POOL_MAX ?? 20),
    });
  },
};

@Global()
@Module({
  providers: [dbProvider],
  exports: [DB_TOKEN],
})
export class DbModule implements OnModuleDestroy {
  constructor() {}

  async onModuleDestroy(): Promise<void> {
    // Pool teardown handled by Db.destroy() in workers; API process exit is enough.
  }
}
