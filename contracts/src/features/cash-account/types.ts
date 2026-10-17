import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import type {
  cashAccountListQuerySchema,
  cashBookQuerySchema,
  createCashAccountSchema,
  updateCashAccountSchema,
} from "./schema";

export type TCreateCashAccountData = z.infer<typeof createCashAccountSchema>;
export type TUpdateCashAccountData = z.infer<typeof updateCashAccountSchema>;
export type TCashAccountListQuery = z.infer<typeof cashAccountListQuerySchema>;
export type TCashBookQuery = z.infer<typeof cashBookQuerySchema>;
export type TCreateCashAccountResponse = IMessageResponse & { id: string };
