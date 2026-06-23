export type FkAction = 'cascade' | 'set null' | 'restrict' | 'no action';
export type ColumnPermission = 'read' | 'write' | 'create' | 'delete';

export interface ObjectType {
  id: string;
  name: string;
  tableName: string;
  baseTypeId: string | null;
  isUserExtensible: boolean;
  description: string | null;
}

export interface ObjectColumn {
  id: string;
  objectTypeId: string;
  name: string;
  sqlType: string;
  isNullable: boolean;
  isPk: boolean;
  isCustom: boolean;
  displayName: string | null;
  i18nKey: string | null;
  formula: string | null;
  defaultExpr: string | null;
}

export interface ObjectIndex {
  id: string;
  objectTypeId: string;
  name: string;
  columns: string[];
  isUnique: boolean;
}

export interface ObjectFk {
  id: string;
  fromTypeId: string;
  toTypeId: string;
  fromColumns: string[];
  toColumns: string[];
  onDelete: FkAction;
  onUpdate: FkAction;
}

export interface ObjectAcl {
  id: string;
  objectTypeId: string;
  columnId: string | null;
  roleName: string;
  permission: ColumnPermission;
  predicate: string | null;
}
