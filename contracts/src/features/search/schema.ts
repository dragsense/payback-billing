import { z } from "zod";
import { ESearchModule } from "./enum.js";

export const globalSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(200),
  limit: z.coerce.number().int().min(1).max(10).optional().default(5),
});

/** One row in a module's result group — enough to render + link, nothing more. */
export const globalSearchResultItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  subtitle: z.string().nullable().optional(),
  /** Extra data the client needs to build a link (e.g. `clientId` for a client subscription). */
  meta: z.record(z.string()).optional(),
});

export const globalSearchResponseSchema = z.object({
  query: z.string(),
  results: z.object({
    [ESearchModule.BUSINESS]: z.array(globalSearchResultItemSchema),
    [ESearchModule.CLIENTS]: z.array(globalSearchResultItemSchema),
    [ESearchModule.STAFF]: z.array(globalSearchResultItemSchema),
    [ESearchModule.SUBSCRIPTIONS]: z.array(globalSearchResultItemSchema),
    [ESearchModule.BILLINGS]: z.array(globalSearchResultItemSchema),
    [ESearchModule.CLIENT_SUBSCRIPTIONS]: z.array(globalSearchResultItemSchema),
  }),
});
