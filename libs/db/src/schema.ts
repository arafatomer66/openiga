/**
 * Database schema typings consumed by Kysely.
 *
 * For Phase 0 we hand-author the metamodel.* shape. Phase 1+ will introduce
 * `kysely-codegen` as a post-migration step to regenerate the rest of the
 * schema (core.*, auth.*, dbq.*, ext_*) from the live PG catalog. That tooling
 * is what lets Designer-driven `ext_*` column additions stay type-safe.
 */

import type { ColumnType, Generated } from 'kysely';

export type Timestamp = ColumnType<Date, Date | string, Date | string>;
export type Uuid = string;

export interface MetamodelObjectTypeTable {
  id: Generated<Uuid>;
  name: string;
  table_name: string;
  base_type_id: Uuid | null;
  is_user_extensible: boolean;
  description: string | null;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface MetamodelObjectColumnTable {
  id: Generated<Uuid>;
  object_type_id: Uuid;
  name: string;
  sql_type: string;
  is_nullable: boolean;
  is_pk: boolean;
  is_custom: boolean;
  display_name: string | null;
  i18n_key: string | null;
  formula: string | null;
  default_expr: string | null;
  created_at: Generated<Timestamp>;
}

export interface MetamodelObjectIndexTable {
  id: Generated<Uuid>;
  object_type_id: Uuid;
  name: string;
  columns: string[];
  is_unique: boolean;
}

export interface MetamodelObjectFkTable {
  id: Generated<Uuid>;
  from_type_id: Uuid;
  to_type_id: Uuid;
  from_columns: string[];
  to_columns: string[];
  on_delete: 'cascade' | 'set null' | 'restrict' | 'no action';
  on_update: 'cascade' | 'set null' | 'restrict' | 'no action';
}

export interface MetamodelObjectAclTable {
  id: Generated<Uuid>;
  object_type_id: Uuid;
  column_id: Uuid | null;
  role_name: string;
  permission: 'read' | 'write' | 'create' | 'delete';
  predicate: string | null;
}

export interface MetamodelScriptTable {
  id: Generated<Uuid>;
  object_type_id: Uuid;
  event: string;
  language: 'typescript';
  source_ts: string;
  is_compiled: boolean;
}

export interface MetamodelSchemaMigrationTable {
  id: Generated<number>;
  version: string;
  applied_at: Generated<Timestamp>;
  checksum: string;
  source: 'core' | 'customer';
}

export interface Database {
  'metamodel.object_type': MetamodelObjectTypeTable;
  'metamodel.object_column': MetamodelObjectColumnTable;
  'metamodel.object_index': MetamodelObjectIndexTable;
  'metamodel.object_fk': MetamodelObjectFkTable;
  'metamodel.object_acl': MetamodelObjectAclTable;
  'metamodel.script': MetamodelScriptTable;
  'metamodel.schema_migration': MetamodelSchemaMigrationTable;
}
