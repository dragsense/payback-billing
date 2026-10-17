import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiSecurity, ApiTags } from "@nestjs/swagger";
import {
  EPermissionAction,
  EResource,
  EUserLevels,
  apiKeyListQuerySchema,
  createApiKeySchema,
  type IApiKeyAvailability,
  type ICreateApiKeyResponse,
  type IPaginatedResponse,
  type TApiKeyListQuery,
  type TCreateApiKeyData,
} from "@payback-billing/contracts";
import {
  CurrentUser,
  JwtOnly,
  RequirePermissions,
  RequireUserLevels,
} from "../auth";
import type { UserEntity } from "../base";
import { ZodValidationPipe } from "../validation";
import { ApiKeyEntity } from "./entities/api-key.entity";
import { ApiKeysService } from "./api-keys.service";

/**
 * API keys: create, list, revoke (JWT session only — keys cannot mint/revoke
 * keys). The platform owner issues them for any business with `userId`; a
 * business owner only for their own business, whatever `userId` says — see
 * `ApiKeysService.targetFor`. Creating needs the business's plan to include
 * API keys. Authenticate machine clients with `X-Api-Key` or
 * `Authorization: Bearer <key>`.
 */
@ApiTags("API Keys")
@ApiBearerAuth("access-token")
@ApiSecurity("api-key")
@JwtOnly()
@RequireUserLevels(EUserLevels.PLATFORM_OWNER, EUserLevels.SUPER_ADMIN)
@Controller("api-keys")
export class ApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

  /** Before `:id` routes. Whether the target business's plan allows new keys. */
  @Get("availability")
  @RequirePermissions({
    resource: EResource.API_KEYS,
    action: EPermissionAction.READ,
  })
  availability(
    @CurrentUser() user: UserEntity,
    @Query("userId", new ParseUUIDPipe({ optional: true })) userId?: string,
  ): Promise<IApiKeyAvailability> {
    return this.apiKeys.availability(userId, user);
  }

  @Get()
  @RequirePermissions({
    resource: EResource.API_KEYS,
    action: EPermissionAction.READ,
  })
  list(
    @CurrentUser() user: UserEntity,
    @Query(new ZodValidationPipe(apiKeyListQuerySchema))
    query: TApiKeyListQuery,
  ): Promise<IPaginatedResponse<ApiKeyEntity>> {
    return this.apiKeys.list(query, user);
  }

  @Post()
  @RequirePermissions({
    resource: EResource.API_KEYS,
    action: EPermissionAction.CREATE,
  })
  create(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(createApiKeySchema)) body: TCreateApiKeyData,
  ): Promise<ICreateApiKeyResponse> {
    return this.apiKeys.create(body, user);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.API_KEYS,
    action: EPermissionAction.DELETE,
  })
  revoke(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<{ message: string }> {
    return this.apiKeys.revoke(id);
  }
}
