import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  globalSearchQuerySchema,
  type IGlobalSearchResponse,
  type TGlobalSearchQuery,
} from "@payback-billing/contracts";
import { CurrentUser } from "../../common/auth";
import type { UserEntity } from "../../common/base";
import { ZodValidationPipe } from "../../common/validation";
import { SearchService } from "./search.service";

/**
 * No `@RequirePermissions` — any signed-in user may call this (still
 * login-gated by the global `AuthGuard`); `SearchService` filters each
 * module out per-caller using the same permission-name rule the guard uses.
 */
@ApiTags("Search")
@ApiBearerAuth("access-token")
@Controller("search")
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  get(
    @CurrentUser() user: UserEntity,
    @Query(new ZodValidationPipe(globalSearchQuerySchema))
    query: TGlobalSearchQuery,
  ): Promise<IGlobalSearchResponse> {
    return this.search.search(user, query);
  }
}
