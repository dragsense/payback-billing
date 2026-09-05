import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { EStorageDriver } from "@payback-billing/contracts";
import type { StorageConfig } from "../../../config/storage.config";
import { STORAGE_PROVIDER } from "./interfaces/storage-provider.interface";
import { LocalStorageProvider } from "./providers/local-storage.provider";

/**
 * Local driver only until `@aws-sdk/client-s3` is added.
 * `STORAGE_DRIVER=s3` falls back to local with a warning at factory time.
 */
@Module({
  imports: [ConfigModule],
  providers: [
    LocalStorageProvider,
    {
      provide: STORAGE_PROVIDER,
      useFactory: (config: ConfigService, local: LocalStorageProvider) => {
        const driver =
          config.get<StorageConfig>("storage")?.driver ?? EStorageDriver.LOCAL;
        if (driver === EStorageDriver.S3) {
          // eslint-disable-next-line no-console
          console.warn(
            "[StorageModule] S3 driver requested but AWS SDK not wired; using local",
          );
        }
        return local;
      },
      inject: [ConfigService, LocalStorageProvider],
    },
  ],
  exports: [STORAGE_PROVIDER, LocalStorageProvider],
})
export class StorageModule {}
