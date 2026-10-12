import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import type {
  cashAccountListQuerySchema,
  cashAccountSchema,
  cashBookEntrySchema,
  cashBookQuerySchema,
  cashBookSchema,
  createCashAccountSchema,
  updateCashAccountSchema,
} from "./schema";

export { ECashAccountType } from "./enum";
export {
  cashAccountSchema,
  createCashAccountSchema,
  updateCashAccountSchema,
  cashAccountListQuerySchema,
  cashBookEntryTypeSchema,
  cashBookEntrySchema,
  cashBookSchema,
  cashBookQuerySchema,
} from "./schema";

export interface ICashAccount extends z.infer<typeof cashAccountSchema> {}
export interface ICashBookEntry extends z.infer<typeof cashBookEntrySchema> {}
export interface ICashBook extends z.infer<typeof cashBookSchema> {}

export type TCreateCashAccountData = z.infer<typeof createCashAccountSchema>;
export type TUpdateCashAccountData = z.infer<typeof updateCashAccountSchema>;
export type TCashAccountListQuery = z.infer<typeof cashAccountListQuerySchema>;
export type TCashBookQuery = z.infer<typeof cashBookQuerySchema>;
export type TCreateCashAccountResponse = IMessageResponse & { id: string };
