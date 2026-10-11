import type { z } from "zod";
import type { globalSearchQuerySchema } from "./schema";

export type TGlobalSearchQuery = z.infer<typeof globalSearchQuerySchema>;
