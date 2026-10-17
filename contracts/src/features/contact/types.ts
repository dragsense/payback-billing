import type { z } from "zod";
import type {
  contactListQuerySchema,
  createContactSchema,
  updateContactSchema,
} from "./schema";

export type TCreateContactData = z.infer<typeof createContactSchema>;
export type TUpdateContactData = z.infer<typeof updateContactSchema>;
export type TContactListQuery = z.infer<typeof contactListQuerySchema>;
