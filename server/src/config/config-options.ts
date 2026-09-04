import type { ConfigModuleOptions } from "@nestjs/config";
import appConfig from "./app.config";
import authConfig from "./auth.config";
import scalarConfig from "./scalar.config";
import { validateEnvironment } from "./environment.validation";

export const configOptions: ConfigModuleOptions = {
  isGlobal: true,
  cache: true,
  ignoreEnvFile: true,
  validate: validateEnvironment,
  load: [appConfig, authConfig, scalarConfig],
};
