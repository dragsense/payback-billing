import type { z } from "zod";
import type { userSchema } from "./schema.js";

export interface IUser extends z.infer<typeof userSchema> {}
