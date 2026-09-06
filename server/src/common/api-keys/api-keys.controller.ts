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
  apiKeyAdminListQuerySchema,
  apiKeyListQuerySchema,
  createApiKeyForUserSchema,
  createApiKeySchema,
  type ICreateApiKeyResponse,
  type IPaginatedResponse,
  type TApiKeyAdminListQuery,
  type TApiKeyListQuery,
  type TCreateApiKeyData,
  type TCreateApiKeyForUserData,
} from "@payback-billing/contracts";
import {
  CurrentUser,
  JwtOnly,
  MaxUserLevel,
  RequirePermissions,
  RequireUserLevels,
} from "../auth";
import type { UserEntity } from "../base";
import { ZodValidationPipe } from "../validation";
import { ApiKeyEntity } from "./entities/api-key.entity";
import { ApiKeysService } from "./api-keys.service";

/**
 * Manage personal API keys (JWT session only — keys cannot mint/revoke keys).
 * Authenticate machine clients with `X-Api-Key` or `Authorization: Bearer <key>`.
 */
@ApiTags("API Keys")
@ApiBearerAuth("access-token")
@ApiSecurity("api-key")
@JwtOnly()
@MaxUserLevel(EUserLevels.SUPER_ADMIN)
@Controller("api-keys")
export class ApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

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
    return this.apiKeys.listForUser(user.id, query);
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
    return this.apiKeys.create(user.id, body);
  }

  @Delete(":id")
  @HttpCode(200)
  @RequirePermissions({
    resource: EResource.API_KEYS,
    action: EPermissionAction.DELETE,
  })
  revoke(
    @CurrentUser() user: UserEntity,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<{ message: string }> {
    return this.apiKeys.revoke(user.id, id);
  }

  /**
   * Platform-owner-only: mint/list/revoke API keys on behalf of any user.
   * `@RequireUserLevels` narrows the class-level `@MaxUserLevel` down to
   * `PLATFORM_OWNER` only for these three routes.
   */
  @Get("admin")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @RequirePermissions({
    resource: EResource.API_KEYS,
    action: EPermissionAction.READ,
  })
  listForUserAsAdmin(
    @Query(new ZodValidationPipe(apiKeyAdminListQuerySchema))
    query: TApiKeyAdminListQuery,
  ): Promise<IPaginatedResponse<ApiKeyEntity>> {
    return this.apiKeys.listForUserAsAdmin(query);
  }

  @Post("admin")
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @RequirePermissions({
    resource: EResource.API_KEYS,
    action: EPermissionAction.CREATE,
  })
  createForUser(
    @Body(new ZodValidationPipe(createApiKeyForUserSchema))
    body: TCreateApiKeyForUserData,
  ): Promise<ICreateApiKeyResponse> {
    return this.apiKeys.createForUser(body);
  }

  @Delete("admin/:id")
  @HttpCode(200)
  @RequireUserLevels(EUserLevels.PLATFORM_OWNER)
  @RequirePermissions({
    resource: EResource.API_KEYS,
    action: EPermissionAction.DELETE,
  })
  revokeAsAdmin(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<{ message: string }> {
    return this.apiKeys.revokeAsAdmin(id);
  }
}
