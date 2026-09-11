import type { z } from "zod";
import type { createContactSchema } from "./schema.js";

export type TCreateContactData = z.infer<typeof createContactSchema>;
