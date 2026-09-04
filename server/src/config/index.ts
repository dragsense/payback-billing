import authConfig from "./auth.config";
import appConfig from "./app.config";
import scalarConfig from "./scalar.config";
import { configOptions } from "./config-options";
import { validateEnvironment } from "./environment.validation";

export { authConfig, appConfig, scalarConfig, configOptions, validateEnvironment };
export type { AuthConfig } from "./auth.config";
export type { AppConfig } from "./app.config";
export type { ScalarConfig } from "./scalar.config";
export {
  Environment,
  EnvironmentVariables,
} from "./dto/environment-variables.dto";
