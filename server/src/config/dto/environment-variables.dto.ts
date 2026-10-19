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
import { EAppMode, EDbMode } from "@payback-billing/contracts";

export enum EEnvironment {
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

  @IsEnum(EEnvironment)
  NODE_ENV!: EEnvironment;

  @IsString()
  @MinLength(1)
  SERVICE_NAME!: string;

  @IsOptional()
  @IsString()
  APP_NAME?: string;

  @IsOptional()
  @IsString()
  APP_URL?: string;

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
  CORS_ORIGIN!: string;

  @IsOptional()
  @IsString()
  CSRF_SKIP_PATHS?: string;

  @IsOptional()
  @IsString()
  CSRF_PROTECTED_PATHS?: string;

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

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  AUTH_API_KEY_ENABLED?: boolean;

  @IsOptional()
  @IsString()
  AUTH_API_KEY_PREFIX?: string;

  @Type(() => Number)
  @IsInt()
  @IsPositive()
  OTP_TTL_MS!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  OTP_MAX_ATTEMPTS!: number;

  /** Seals TOTP secrets — required; lives outside the database. */
  @IsString()
  @MinLength(32)
  TWO_FACTOR_ENCRYPTION_KEY!: string;

  @IsOptional()
  @IsString()
  TWO_FACTOR_ISSUER?: string;

  // ─── Redis / cache ──────────────────────────────────────────────────────

  @IsOptional()
  @IsString()
  REDIS_URL?: string;

  @IsOptional()
  @IsString()
  REDIS_HOST?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  REDIS_PORT?: number;

  @IsOptional()
  @IsString()
  REDIS_PASSWORD?: string;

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
  @IsString()
  CACHE_PASSWORD?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  CACHE_DB?: number;

  @IsOptional()
  @IsString()
  CACHE_PREFIX?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  CACHE_DEFAULT_TTL?: number;

  // ─── Cluster ─────────────────────────────────────────────────────────────

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  CLUSTER_ENABLED?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  CLUSTER_WORKERS?: number;

  @IsOptional()
  @IsString()
  CLIENT_STATIC_DIR?: string;

  // ─── Feature flags ───────────────────────────────────────────────────────

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  ACTIVITY_LOGS_ENABLED?: boolean;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  EVENTS_ENABLED?: boolean;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  ENCRYPTION_ENABLED?: boolean;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  DB_ENCRYPTION_ENABLED?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(32)
  ENCRYPTION_KEY?: string;

  @IsOptional()
  @IsString()
  ENCRYPTION_ALGORITHM?: string;

  @IsOptional()
  @IsString()
  ENCRYPTION_AAD?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  ENCRYPTION_ITERATIONS?: number;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  BULL_BOARD_ENABLED?: boolean;

  @IsOptional()
  @IsString()
  BULL_BOARD_ROUTE?: string;

  @IsOptional()
  @IsString()
  BULL_BOARD_USER?: string;

  @IsOptional()
  @IsString()
  BULL_BOARD_PASSWORD?: string;

  // ─── Tenant ──────────────────────────────────────────────────────────────

  /** Unset → `single_user` (see `tenant.config`). A typo fails the boot. */
  @IsOptional()
  @IsEnum(EAppMode)
  APP_MODE?: EAppMode;

  @IsOptional()
  @IsEnum(EDbMode)
  DB_MODE?: EDbMode;

  @IsOptional()
  @IsString()
  RESERVED_DOMAINS?: string;

  // ─── Storage ─────────────────────────────────────────────────────────────

  @IsOptional()
  @IsString()
  STORAGE_DRIVER?: string;

  @IsOptional()
  @IsString()
  UPLOAD_LOCAL_ROOT?: string;

  @IsOptional()
  @IsString()
  UPLOAD_PUBLIC_BASE_URL?: string;

  @IsOptional()
  @IsString()
  AWS_ACCESS_KEY_ID?: string;

  @IsOptional()
  @IsString()
  AWS_SECRET_ACCESS_KEY?: string;

  @IsOptional()
  @IsString()
  AWS_REGION?: string;

  @IsOptional()
  @IsString()
  AWS_S3_BUCKET?: string;

  @IsOptional()
  @IsString()
  AWS_S3_PUBLIC_URL?: string;

  @IsOptional()
  @IsString()
  AWS_S3_ENDPOINT?: string;

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  AWS_S3_FORCE_PATH_STYLE?: boolean;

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
  @ToBoolean()
  @IsBoolean()
  MAIL_ENABLED?: boolean;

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

  // ─── Seed / platform owner ──────────────────────────────────────────────

  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  SEED_ENABLED?: boolean;

  @IsOptional()
  @IsString()
  PLATFORM_OWNER_EMAIL?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  PLATFORM_OWNER_PASSWORD?: string;

  @IsOptional()
  @IsString()
  PLATFORM_OWNER_FIRST_NAME?: string;

  @IsOptional()
  @IsString()
  PLATFORM_OWNER_LAST_NAME?: string;

  // ─── Notifications (Web Push / FCM) ───────────────────────────────────────

  @IsOptional()
  @IsString()
  VAPID_PUBLIC_KEY?: string;

  @IsOptional()
  @IsString()
  VAPID_PRIVATE_KEY?: string;

  @IsOptional()
  @IsString()
  VAPID_EMAIL?: string;

  @IsOptional()
  @IsString()
  FIREBASE_PROJECT_ID?: string;

  @IsOptional()
  @IsString()
  FIREBASE_CLIENT_EMAIL?: string;

  @IsOptional()
  @IsString()
  FIREBASE_PRIVATE_KEY?: string;

  // ─── Tax authorities (no defaults; a send needing a missing URL fails) ────

  /** `true` only on the real production server — lets it file for real. */
  @IsOptional()
  @IsString()
  TAX_PRODUCTION_ENABLED?: string;

  @IsOptional()
  @IsString()
  FBR_SANDBOX_POST_API?: string;

  @IsOptional()
  @IsString()
  FBR_SANDBOX_VALIDATE_API?: string;

  @IsOptional()
  @IsString()
  FBR_POST_API?: string;

  /** One URL for PRA's sandbox and live accounts — the token decides. */
  @IsOptional()
  @IsString()
  PRA_POST_API?: string;

  @IsOptional()
  @IsString()
  PRA_VERIFY_URL?: string;
}
