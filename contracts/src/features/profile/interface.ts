import type { z } from "zod";
import type { profileSchema } from "./schema.js";

export interface IProfile extends z.infer<typeof profileSchema> {}
