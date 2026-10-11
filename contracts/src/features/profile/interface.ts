import type { z } from "zod";
import type { profileSchema } from "./schema";

export interface IProfile extends z.infer<typeof profileSchema> {}
