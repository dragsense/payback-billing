import {
  SetMetadata,
  createParamDecorator,
  ExecutionContext,
} from "@nestjs/common";
import type { UserEntity } from "../../base";

export const IS_PUBLIC_KEY = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UserEntity | undefined =>
    context.switchToHttp().getRequest<{ user?: UserEntity }>().user,
);

/** Alias for Controllers that prefer `AuthUser` naming. */
export const AuthUser = CurrentUser;

export const REQUIRED_USER_LEVELS_KEY = "requiredUserLevels";
export const RequireUserLevels = (...levels: number[]) =>
  SetMetadata(REQUIRED_USER_LEVELS_KEY, levels);

/** Lower numeric levels are more privileged (`EUserLevels`). */
export const MAX_USER_LEVEL_KEY = "maxUserLevel";
export const MaxUserLevel = (level: number) =>
  SetMetadata(MAX_USER_LEVEL_KEY, level);
