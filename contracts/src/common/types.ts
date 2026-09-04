import type { z } from "zod";
import type { getQuerySchema, listQuerySchema } from "./schema";

export type TListQuery = z.infer<typeof listQuerySchema>;
export type TGetQuery = z.infer<typeof getQuerySchema>;
