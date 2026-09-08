import type { ValueTransformer } from "typeorm";

/**
 * `decimal`/`numeric` columns come back from pg as strings. The contracts
 * type these fields as `number`, so convert on read and let pg parse on write.
 */
export const numericTransformer: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null): number | null =>
    value === null || value === undefined ? null : Number(value),
};
