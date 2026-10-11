import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import {
  createStaffPaymentSchema,
  createStaffSchema,
  staffListQuerySchema,
  staffSlipQuerySchema,
  updateStaffPaymentSchema,
  updateStaffSchema,
} from "./schema";

export type TCreateStaffData = z.infer<typeof createStaffSchema>;
export type TUpdateStaffData = z.infer<typeof updateStaffSchema>;
export type TStaffListQuery = z.infer<typeof staffListQuerySchema>;
export type TCreateStaffPaymentData = z.infer<typeof createStaffPaymentSchema>;
export type TUpdateStaffPaymentData = z.infer<typeof updateStaffPaymentSchema>;
export type TStaffSlipQuery = z.infer<typeof staffSlipQuerySchema>;

export type TStaffCredentials = {
  email: string;
  password: string;
};

export type TCreateStaffResponse = IMessageResponse & {
  credentials: TStaffCredentials;
};
