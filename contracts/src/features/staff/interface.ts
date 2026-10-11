import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface";
import type {
  staffPaymentSchema,
  staffSchema,
  staffSlipSchema,
} from "./schema";
import type { TStaffCredentials } from "./types";

export interface IStaff extends z.infer<typeof staffSchema> {}
export interface IStaffPayment extends z.infer<typeof staffPaymentSchema> {}
export interface IStaffSlip extends z.infer<typeof staffSlipSchema> {}

export interface ICreateStaffResponse extends IMessageResponse {
  credentials: TStaffCredentials;
}
