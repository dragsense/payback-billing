import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import {
  Environment,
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
    PORT: 3000,
    LOG_DIR: "logs",
    HOST: "0.0.0.0",
    API_DOCS_ENABLED: !isProduction,
    CSRF_ENABLED: true,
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
    ACCESS_COOKIE_PATH: "/server",
    REFRESH_COOKIE_NAME: "refresh_token",
    REFRESH_COOKIE_PATH: "/server/auth",
    OTP_TTL_MS: 300_000,
    OTP_MAX_ATTEMPTS: 5,
    CACHE_ENABLED: false,
    SCALAR_THEME: "kepler",
    SCALAR_TITLE: "Payback Billing API",
    SCALAR_DESCRIPTION: "Payback Billing API with shared Zod contracts",
    SCALAR_LAYOUT: "modern",
  };
}

export function validateEnvironment(
  input: Record<string, unknown>,
): EnvironmentVariables {
  const nodeEnv = String(input.NODE_ENV ?? Environment.Development);
  const isProduction = nodeEnv === Environment.Production;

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
