import type { ConfigModuleOptions } from "@nestjs/config";
import activityLogsConfig from "./activity-logs.config";
import appConfig from "./app.config";
import authConfig from "./auth.config";
import bullBoardConfig from "./bull-board.config";
import bullQueueConfig from "./bull-queue.config";
import cacheConfig from "./cache.config";
import clusterConfig from "./cluster.config";
import encryptionConfig from "./encryption.config";
import eventsConfig from "./events.config";
import mailerConfig from "./mailer.config";
import platformOwnerConfig from "./platform-owner.config";
import scalarConfig from "./scalar.config";
import securitySkipConfig from "./security-skip.config";
import storageConfig from "./storage.config";
import tenantConfig from "./tenant.config";
import notificationConfig from "./notification.config";
import taxAuthoritiesConfig from "./tax-authorities.config";
import { validateEnvironment } from "./environment.validation";

export const configOptions: ConfigModuleOptions = {
  isGlobal: true,
  cache: true,
  ignoreEnvFile: true,
  validate: validateEnvironment,
  load: [
    appConfig,
    authConfig,
    mailerConfig,
    platformOwnerConfig,
    securitySkipConfig,
    scalarConfig,
    clusterConfig,
    cacheConfig,
    bullQueueConfig,
    bullBoardConfig,
    storageConfig,
    activityLogsConfig,
    eventsConfig,
    encryptionConfig,
    tenantConfig,
    notificationConfig,
    taxAuthoritiesConfig,
  ],
};
