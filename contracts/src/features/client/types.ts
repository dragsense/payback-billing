import type { z } from "zod";
import type { IMessageResponse } from "../../common/interface.js";
import {
  clientListQuerySchema,
  createClientSchema,
  updateClientSchema,
} from "./schema.js";

export type TCreateClientData = z.input<typeof createClientSchema>;
export type TUpdateClientData = z.input<typeof updateClientSchema>;
export type TClientListQuery = z.infer<typeof clientListQuerySchema>;

export type TClientCredentials = {
  email: string;
  password: string;
};

/** Create only — message + one-time portal credentials. */
export type TCreateClientResponse = IMessageResponse & {
  credentials: TClientCredentials;
};
