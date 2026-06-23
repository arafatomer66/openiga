import type { Db } from '@openiga/db';
import type { ObjectType, ObjectColumn } from './types.js';

export class MetamodelRepository {
  constructor(private readonly db: Db) {}

  async listObjectTypes(): Promise<ObjectType[]> {
    const rows = await this.db
      .selectFrom('metamodel.object_type')
      .selectAll()
      .orderBy('name')
      .execute();
    return rows.map(rowToObjectType);
  }

  async findObjectTypeByName(name: string): Promise<ObjectType | null> {
    const row = await this.db
      .selectFrom('metamodel.object_type')
      .selectAll()
      .where('name', '=', name)
      .executeTakeFirst();
    return row ? rowToObjectType(row) : null;
  }

  async listColumns(objectTypeId: string): Promise<ObjectColumn[]> {
    const rows = await this.db
      .selectFrom('metamodel.object_column')
      .selectAll()
      .where('object_type_id', '=', objectTypeId)
      .orderBy('name')
      .execute();
    return rows.map(rowToObjectColumn);
  }
}

function rowToObjectType(r: {
  id: string;
  name: string;
  table_name: string;
  base_type_id: string | null;
  is_user_extensible: boolean;
  description: string | null;
}): ObjectType {
  return {
    id: r.id,
    name: r.name,
    tableName: r.table_name,
    baseTypeId: r.base_type_id,
    isUserExtensible: r.is_user_extensible,
    description: r.description,
  };
}

function rowToObjectColumn(r: {
  id: string;
  object_type_id: string;
  name: string;
  sql_type: string;
  is_nullable: boolean;
  is_pk: boolean;
  is_custom: boolean;
  display_name: string | null;
  i18n_key: string | null;
  formula: string | null;
  default_expr: string | null;
}): ObjectColumn {
  return {
    id: r.id,
    objectTypeId: r.object_type_id,
    name: r.name,
    sqlType: r.sql_type,
    isNullable: r.is_nullable,
    isPk: r.is_pk,
    isCustom: r.is_custom,
    displayName: r.display_name,
    i18nKey: r.i18n_key,
    formula: r.formula,
    defaultExpr: r.default_expr,
  };
}
