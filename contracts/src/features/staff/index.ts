export { EStaffPayType } from "./enum";
export {
  staffSchema,
  createStaffSchema,
  updateStaffSchema,
  staffListQuerySchema,
  staffPaymentSchema,
  createStaffPaymentSchema,
  updateStaffPaymentSchema,
  staffSlipQuerySchema,
  staffSlipSchema,
} from "./schema";
export type {
  IStaff,
  ICreateStaffResponse,
  IStaffPayment,
  IStaffSlip,
} from "./interface";
export type {
  TCreateStaffData,
  TUpdateStaffData,
  TStaffListQuery,
  TCreateStaffPaymentData,
  TUpdateStaffPaymentData,
  TStaffSlipQuery,
  TStaffCredentials,
  TCreateStaffResponse,
} from "./types";
