import type { z } from "zod";
import type {
  cashAccountSchema,
  cashBookEntrySchema,
  cashBookSchema,
} from "./schema";

export interface ICashAccount extends z.infer<typeof cashAccountSchema> {}
export interface ICashBookEntry extends z.infer<typeof cashBookEntrySchema> {}
export interface ICashBook extends z.infer<typeof cashBookSchema> {}
