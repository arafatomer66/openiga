import { Controller, Get, Inject, Param } from '@nestjs/common';
import { MetamodelRepository, type ObjectType, type ObjectColumn } from '@openiga/metamodel';

@Controller('metamodel')
export class MetamodelController {
  constructor(@Inject(MetamodelRepository) private readonly repo: MetamodelRepository) {}

  @Get('object-types')
  list(): Promise<ObjectType[]> {
    return this.repo.listObjectTypes();
  }

  @Get('object-types/:id/columns')
  columns(@Param('id') id: string): Promise<ObjectColumn[]> {
    return this.repo.listColumns(id);
  }
}
