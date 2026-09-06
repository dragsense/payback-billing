import type { IGlobalSearchResponse } from "@payback-billing/contracts";
import { BaseService } from "~/lib/api";

class GlobalSearchService extends BaseService<IGlobalSearchResponse> {
  constructor() {
    super("/search");
  }

  search(q: string, limit = 5) {
    return this.getSingle<IGlobalSearchResponse>({ q, limit });
  }
}

export const globalSearchService = new GlobalSearchService();
