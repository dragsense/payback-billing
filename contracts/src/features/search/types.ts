import type { z } from "zod";
import type { globalSearchQuerySchema } from "./schema.js";

export type TGlobalSearchQuery = z.infer<typeof globalSearchQuerySchema>;
