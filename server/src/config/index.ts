import authConfig from "./auth.config";
import appConfig from "./app.config";
import mailerConfig from "./mailer.config";
import scalarConfig from "./scalar.config";
import platformOwnerConfig from "./platform-owner.config";
import securitySkipConfig from "./security-skip.config";
import { configOptions } from "./config-options";
import { validateEnvironment } from "./environment.validation";

export {
  authConfig,
  appConfig,
  mailerConfig,
  scalarConfig,
  platformOwnerConfig,
  securitySkipConfig,
  configOptions,
  validateEnvironment,
};
export type { AuthConfig } from "./auth.config";
export type { AppConfig } from "./app.config";
export type { MailerConfig } from "./mailer.config";
export type { ScalarConfig } from "./scalar.config";
export type {
  PlatformCompanyConfig,
  PlatformIntegrationConfig,
  PlatformOwnerConfig,
} from "./platform-owner.config";
export type { SecuritySkipConfig } from "./security-skip.config";
export {
  matchesSecurityPath,
  requestPathFromUrl,
  DEFAULT_CSRF_SKIP_PATHS,
  DEFAULT_CSRF_PROTECTED_PATHS,
} from "./security-skip.config";
export {
  Environment,
  EnvironmentVariables,
} from "./dto/environment-variables.dto";

export {
  default as clusterConfig,
  getClusterConfig,
  type ClusterConfig,
} from "./cluster.config";
export {
  default as cacheConfig,
  type CacheConfig,
} from "./cache.config";
export {
  default as bullQueueConfig,
  getBullQueueConfig,
  type BullQueueConfig,
} from "./bull-queue.config";
export {
  default as bullBoardConfig,
  isBullBoardEnabled,
  type BullBoardConfig,
} from "./bull-board.config";
export {
  default as storageConfig,
  type StorageConfig,
  type StorageS3Config,
} from "./storage.config";
export {
  default as activityLogsConfig,
  type ActivityLogsConfig,
} from "./activity-logs.config";
export {
  default as eventsConfig,
  type EventsConfig,
} from "./events.config";
export {
  default as encryptionConfig,
  type EncryptionConfig,
} from "./encryption.config";
export {
  default as tenantConfig,
  type TenantConfig,
} from "./tenant.config";
export {
  default as notificationConfig,
  type NotificationConfig,
} from "./notification.config";
export {
  default as taxAuthoritiesConfig,
  type TaxAuthoritiesConfig,
} from "./tax-authorities.config";
export {
  parseRedisUrl,
  redisConnectionToUrl,
  type RedisConnection,
} from "./redis.utils";
