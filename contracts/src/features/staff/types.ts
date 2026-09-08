import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  createStaffSchema,
  staffListQuerySchema,
  updateStaffSchema,
} from "./schema.js";

export type TCreateStaffData = z.infer<typeof createStaffSchema>;
export type TUpdateStaffData = z.infer<typeof updateStaffSchema>;
export type TStaffListQuery = z.infer<typeof staffListQuerySchema>;

export type TStaffCredentials = {
  email: string;
  password: string;
};

export type TCreateStaffResponse = IMessageResponse & {
  credentials: TStaffCredentials;
};
