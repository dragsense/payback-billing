import type { z } from "zod";
import type { userSchema } from "./schema";

export interface IUser extends z.infer<typeof userSchema> {}
