import { ESearchModule, type IGlobalSearchResponse } from "@payback-billing/contracts";
import type { OpConfig } from "~/ops";
import { globalSearchService } from "../api";

const MIN_QUERY_LENGTH = 2;

function emptyResult(query: string): IGlobalSearchResponse {
  return {
    query,
    results: {
      [ESearchModule.BUSINESS]: [],
      [ESearchModule.CLIENTS]: [],
      [ESearchModule.STAFF]: [],
      [ESearchModule.SUBSCRIPTIONS]: [],
      [ESearchModule.BILLINGS]: [],
      [ESearchModule.CLIENT_SUBSCRIPTIONS]: [],
    },
  };
}

export const globalSearchOpsCore = {
  search: {
    kind: "query" as const,
    initialParams: { q: "", limit: 5 },
    queryKey: (params: Record<string, unknown>) =>
      ["global-search", params.q, params.limit] as const,
    fetch: (params: Record<string, unknown>) => {
      const q = typeof params.q === "string" ? params.q.trim() : "";
      if (q.length < MIN_QUERY_LENGTH) {
        return Promise.resolve(emptyResult(q));
      }
      return globalSearchService.search(q, Number(params.limit ?? 5));
    },
    queryOptions: {
      staleTime: 15_000,
    },
  },
} satisfies Record<string, OpConfig>;
