import type { z } from "zod";
import type { contactSchema } from "./schema";

export interface IContact extends z.infer<typeof contactSchema> {}
