import type { z } from "zod";
import type { querySchema } from "./schema";

export type TQuery = z.infer<typeof querySchema>;
