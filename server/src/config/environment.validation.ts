import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import {
  EEnvironment,
  EnvironmentVariables,
} from "./dto/environment-variables.dto";

/** Dev-safe defaults merged under `input` so partial env still validates. */
function buildDefaults(
  nodeEnv: string,
  isProduction: boolean,
): Record<string, unknown> {
  return {
    NODE_ENV: nodeEnv,
    SERVICE_NAME: "payback-billing-server",
    APP_NAME: "Payback Billing",
    APP_URL: "http://localhost:8088/app",
    PORT: 3000,
    LOG_DIR: "logs",
    HOST: "0.0.0.0",
    API_DOCS_ENABLED: !isProduction,
    CSRF_ENABLED: true,
    CORS_ORIGIN: "http://localhost:8088",
    PUBLIC_SERVER_PATH: "/server",
    DB_HOST: "postgres",
    DB_PORT: 5432,
    DB_USER: "postgres",
    DB_PASS: "postgres",
    DB_NAME: "payback_billing",
    TYPEORM_SYNCHRONIZE: false,
    COOKIE_SECRET: isProduction
      ? undefined
      : "dev-cookie-secret-change-me!!",
    JWT_SECRET: isProduction
      ? undefined
      : "dev-jwt-secret-change-me-32chars!!",
    JWT_ACCESS_TTL_SEC: 900,
    JWT_REFRESH_TTL_SEC: 604800,
    ACCESS_COOKIE_NAME: "access_token",
    ACCESS_COOKIE_PATH: "/server/api",
    REFRESH_COOKIE_NAME: "refresh_token",
    REFRESH_COOKIE_PATH: "/server/api/auth",
    AUTH_API_KEY_ENABLED: true,
    AUTH_API_KEY_PREFIX: "tk_",
    OTP_TTL_MS: 300_000,
    OTP_MAX_ATTEMPTS: 5,
    TWO_FACTOR_ENCRYPTION_KEY: isProduction
      ? undefined
      : "dev-two-factor-key-change-me-32chars!!",
    CLUSTER_ENABLED: false,
    CACHE_ENABLED: false,
    CACHE_PREFIX: "payback-billing",
    CACHE_DEFAULT_TTL: 300,
    REDIS_HOST: "redis",
    ACTIVITY_LOGS_ENABLED: true,
    EVENTS_ENABLED: true,
    ENCRYPTION_ENABLED: false,
    BULL_BOARD_ENABLED: !isProduction,
    BULL_BOARD_ROUTE: "/queues",
    BULL_BOARD_USER: "admin",
    BULL_BOARD_PASSWORD: "admin",
    STORAGE_DRIVER: "local",
    UPLOAD_LOCAL_ROOT: `${process.cwd()}/public`,
    APP_MODE: "single_user",
    DB_MODE: "single",
    MAIL_ENABLED: true,
    MAIL_HOST: "mailpit",
    MAIL_PORT: 1025,
    MAIL_FROM: "noreply@localhost",
    SCALAR_THEME: "kepler",
    SCALAR_TITLE: "Payback Billing API",
    SCALAR_DESCRIPTION: "Payback Billing API with shared Zod contracts",
    SCALAR_LAYOUT: "modern",
    SEED_ENABLED: true,
    PLATFORM_OWNER_EMAIL: "owner@email.com",
    PLATFORM_OWNER_PASSWORD: isProduction ? undefined : "admin123",
    PLATFORM_OWNER_FIRST_NAME: "John",
    PLATFORM_OWNER_LAST_NAME: "Doe",
  };
}

export function validateEnvironment(
  input: Record<string, unknown>,
): EnvironmentVariables {
  const nodeEnv = String(input.NODE_ENV ?? EEnvironment.Development);
  const isProduction = nodeEnv === EEnvironment.Production;

  const values = {
    ...buildDefaults(nodeEnv, isProduction),
    ...input,
  };

  const environment = plainToInstance(EnvironmentVariables, values, {
    enableImplicitConversion: false,
  });
  const errors = validateSync(environment, {
    skipMissingProperties: false,
    whitelist: true,
  });

  if (errors.length) {
    const details = errors
      .flatMap((error) => Object.values(error.constraints ?? {}))
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return environment;
}
