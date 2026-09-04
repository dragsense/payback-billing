import { Transform, Type } from "class-transformer";
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  MinLength,
} from "class-validator";

export enum Environment {
  Development = "development",
  Production = "production",
  Staging = "staging",
  Test = "test",
  Testing = "testing",
}

const ToBoolean = () =>
  Transform(({ value }) => {
    if (typeof value === "boolean") return value;
    return String(value).toLowerCase() === "true";
  });

/**
 * Validated `process.env` shape for payback-billing server.
 * Required fields keep boot healthy; Scalar / mail extras stay optional.
 */
export class EnvironmentVariables {
  // ─── Core ───────────────────────────────────────────────────────────────

  @IsEnum(Environment)
  NODE_ENV!: Environment;

  @IsString()
  @MinLength(1)
  SERVICE_NAME!: string;

  @Type(() => Number)
  @IsInt()
  @IsPositive()
  PORT!: number;

  @IsOptional()
  @IsString()
  LOG_DIR?: string;

  @IsOptional()
  @IsString()
  HOST?: string;

  @ToBoolean()
  @IsBoolean()
  API_DOCS_ENABLED!: boolean;

  @ToBoolean()
  @IsBoolean()
  CSRF_ENABLED!: boolean;

  @IsString()
  @MinLength(1)
  PUBLIC_SERVER_PATH!: string;

  // ─── Database ───────────────────────────────────────────────────────────

  @IsOptional()
  @IsString()
  DATABASE_URL?: string;

  @IsOptional()
  @IsString()
  DB_HOST?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  DB_PORT?: number;

  @IsOptional()
  @IsString()
  DB_USER?: string;

  @IsOptional()
  @IsString()
  DB_PASS?: string;

  @IsOptional()
  @IsString()
  DB_NAME?: string;

  @ToBoolean()
  @IsBoolean()
  TYPEORM_SYNCHRONIZE!: boolean;

  // ─── Auth / JWT ─────────────────────────────────────────────────────────

  @IsString()
  @MinLength(16)
  COOKIE_SECRET!: string;

  @IsString()
  @MinLength(32)
  JWT_SECRET!: string;

  @Type(() => Number)
  @IsInt()
  @IsPositive()
  JWT_ACCESS_TTL_SEC!: number;

  @Type(() => Number)
  @IsInt()
  @IsPositive()
  JWT_REFRESH_TTL_SEC!: number;

  @IsString()
  @MinLength(1)
  ACCESS_COOKIE_NAME!: string;

  @IsOptional()
  @IsString()
  ACCESS_COOKIE_PATH?: string;

  @IsString()
  @MinLength(1)
  REFRESH_COOKIE_NAME!: string;

  @IsOptional()
  @IsString()
  REFRESH_COOKIE_PATH?: string;

  @Type(() => Number)
  @IsInt()
  @IsPositive()
  OTP_TTL_MS!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  OTP_MAX_ATTEMPTS!: number;

  // ─── Redis / cache (optional until wired) ───────────────────────────────

  @IsOptional()
  @IsString()
  REDIS_HOST?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  REDIS_PORT?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  REDIS_DB?: number;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  CACHE_ENABLED?: boolean;

  @IsOptional()
  @IsString()
  CACHE_HOST?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  CACHE_PORT?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  CACHE_DB?: number;

  // ─── Mail ───────────────────────────────────────────────────────────────

  @IsOptional()
  @IsString()
  MAIL_HOST?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  MAIL_PORT?: number;

  @IsOptional()
  @IsString()
  MAIL_FROM?: string;

  @IsOptional()
  @IsString()
  MAIL_USER?: string;

  @IsOptional()
  @IsString()
  MAIL_PASS?: string;

  // ─── Scalar ─────────────────────────────────────────────────────────────

  @IsOptional()
  @IsString()
  SCALAR_THEME?: string;

  @IsOptional()
  @IsString()
  SCALAR_TITLE?: string;

  @IsOptional()
  @IsString()
  SCALAR_DESCRIPTION?: string;

  @IsOptional()
  @IsString()
  SCALAR_LAYOUT?: string;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  SCALAR_SHOW_SIDEBAR?: boolean;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  SCALAR_HIDE_DOWNLOAD?: boolean;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  SCALAR_HIDE_TRY_IT?: boolean;
}
