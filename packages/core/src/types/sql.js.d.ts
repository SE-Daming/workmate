declare module "sql.js" {
  export type SqlValue = string | number | null | Uint8Array;

  export interface ParamsObject {
    [key: string]: SqlValue;
  }

  export type BindParams = SqlValue[] | ParamsObject;

  export interface QueryExecResult {
    columns: string[];
    values: SqlValue[][];
  }

  export interface Statement {
    bind(params?: BindParams): boolean;
    step(): boolean;
    getAsObject(): ParamsObject;
    get(params?: BindParams): SqlValue[];
    getColumnName(index: number): string;
    getColumnNames(): string[];
    run(params?: BindParams): void;
    free(): boolean;
  }

  export interface Database {
    run(sql: string, params?: BindParams): Database;
    exec(sql: string, params?: BindParams): QueryExecResult[];
    prepare(sql: string): Statement;
    export(): Uint8Array;
    close(): void;
    each(sql: string, params: BindParams, callback: (row: ParamsObject) => void, done: () => void): void;
  }

  export interface SqlJsStatic {
    Database: new (data?: ArrayLike<number>) => Database;
  }

  export interface SqlJsConfig {
    locateFile?: (file: string) => string;
  }

  export default function initSqlJs(config?: SqlJsConfig): Promise<SqlJsStatic>;
}