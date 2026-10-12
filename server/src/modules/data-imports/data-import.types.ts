import type {
  EBackupType,
  EDataImportFieldType,
  EDataImportType,
} from "@payback-billing/contracts";

/** One sheet row after mapping: field key → the cell, read as the field's type. */
export type TImportRow = {
  /** The row as the spreadsheet numbers it. */
  rowNumber: number;
  values: Record<string, unknown>;
};

export type TImportOutcome = "created" | "updated" | "skipped";

/**
 * Thrown by a module to leave a record out on purpose — it already exists,
 * say. The rows count as skipped, not failed, and the reason is kept.
 */
export class ImportSkipped extends Error {}

export type TImportContext = {
  tenantId: string | null;
  userId: string | null;
  /** The switches the import was started with. */
  options: Record<string, unknown>;
};

export type TImportFieldDef = {
  key: string;
  label: string;
  /** Defaults to text. */
  type?: EDataImportFieldType;
  required?: boolean;
  hint?: string;
  example?: string;
  /** Other headings this column is commonly given, for the suggested mapping. */
  aliases?: string[];
};

export type TImportOptionDef = {
  key: string;
  label: string;
  hint?: string;
  default?: boolean;
};

/**
 * What a module hands the importer to have its sheet imported: the columns it
 * takes, and how one record is written. The module registers it on start-up
 * (`DataImportRegistry.register`) and exposes its routes with
 * `createDataImportController`.
 */
export type TDataImportDefinition = {
  type: EDataImportType;
  /** Plural, as it reads in a sentence — "products". */
  noun: string;
  fields: TImportFieldDef[];
  options?: TImportOptionDef[];
  /**
   * A field whose value ties consecutive rows into one record — an invoice
   * number shared by the rows that are its lines. Rows with it blank stand
   * alone.
   */
  groupBy?: string;
  /**
   * Writes one record. `rows` is a single row unless `groupBy` tied several
   * together. Throwing fails those rows with the error's message (or skips
   * them, for an `ImportSkipped`); the import carries on.
   */
  importRecord(
    rows: TImportRow[],
    context: TImportContext,
  ): Promise<TImportOutcome>;
  /**
   * The module's backup: every record of the business as a sheet under the
   * same headings the import reads, so the file can be put straight back
   * through it. Registered with the backups module, which serves it.
   */
  backup?: {
    type: EBackupType;
    /** "Products backup" — as it reads in the notification. */
    title: string;
    count(): Promise<number>;
    /** Every record, keyed like `fields`. */
    rows(): Promise<Record<string, unknown>[]>;
  };
};
