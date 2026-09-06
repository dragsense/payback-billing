import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  createStaffSchema,
  createStaffUserSchema,
  staffListQuerySchema,
  staffSchema,
  updateStaffSchema,
} from "./schema.js";

export interface IStaff extends z.infer<typeof staffSchema> {}

export type TCreateStaffData = z.input<typeof createStaffSchema>;
export type TUpdateStaffData = z.input<typeof updateStaffSchema>;
export type TStaffListQuery = z.infer<typeof staffListQuerySchema>;

export type TCreateStaffUserData = z.input<typeof createStaffUserSchema>;

export type TStaffCredentials = {
  email: string;
  password: string;
};

export type TCreateStaffResponse = IMessageResponse & {
  credentials: TStaffCredentials;
};
