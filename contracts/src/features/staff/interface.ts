import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import type { staffSchema } from "./schema.js";
import type { TStaffCredentials } from "./types.js";

export interface IStaff extends z.infer<typeof staffSchema> {}

export interface ICreateStaffResponse extends IMessageResponse {
  credentials: TStaffCredentials;
}
