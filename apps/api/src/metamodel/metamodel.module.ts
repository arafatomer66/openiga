import { Inject, Module, type Provider } from '@nestjs/common';
import { MetamodelRepository } from '@openiga/metamodel';
import type { Db } from '@openiga/db';
import { DB_TOKEN } from '../db/db.module.js';
import { MetamodelController } from './metamodel.controller.js';

const repoProvider: Provider = {
  provide: MetamodelRepository,
  useFactory: (db: Db) => new MetamodelRepository(db),
  inject: [DB_TOKEN],
};

@Module({
  controllers: [MetamodelController],
  providers: [repoProvider],
  exports: [MetamodelRepository],
})
export class MetamodelModule {
  // The Inject decorator import keeps DB_TOKEN as a value reference; satisfies TS.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  constructor(@Inject(DB_TOKEN) _db: Db) {}
}
