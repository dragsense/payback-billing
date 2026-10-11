import type { z } from "zod";
import type { createContactSchema } from "./schema";

export type TCreateContactData = z.infer<typeof createContactSchema>;
