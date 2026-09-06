import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { migrations } from "../migrations";
import { MigrationsRunnerService } from "./migrations-runner.service";
import { ActivityLogEntity } from "../common/activity-logs/entities";
import { BusinessEntity } from "../common/base/business/entities/business.entity";
import { CompanyInformationEntity } from "../modules/company-information/entities";
import {
  FcmDeviceTokenEntity,
  NotificationEntity,
  PushSubscriptionEntity,
} from "../common/base/notifications/entities";
import { SettingEntity } from "../common/base/settings/entities/setting.entity";
import {
  BusinessSubscriptionEntity,
  BusinessSubscriptionHistoryEntity,
} from "../modules/business-subscriptions/entities";
import { BusinessSubscriptionBillingEntity } from "../modules/business-subscription-billings/entities";
import { BillingEntity, BillingLineItemEntity } from "../modules/billings/entities";
import { StaffEntity } from "../modules/staff/entities";
import { ProductEntity } from "../modules/products/entities";
import { PurchaseEntity, PurchaseItemEntity } from "../modules/purchases/entities";
import { InventoryMovementEntity } from "../modules/inventory-movements/entities";
import { ClientEntity } from "../modules/clients/entities";
import { ClientSubscriptionPlanEntity } from "../modules/client-subscription-plans/entities";
import {
  ClientSubscriptionEntity,
  ClientSubscriptionHistoryEntity,
} from "../modules/client-subscriptions/entities";
import { ClientSubscriptionBillingEntity } from "../modules/client-subscription-billings/entities";
import { BusinessThemeEntity } from "../modules/business-themes/entities";
import {
  BillingIntegrationStatusEntity,
  BusinessIntegrationEntity,
} from "../modules/business-integrations/entities";
import { SubscriptionEntity } from "../modules/subscriptions/entities";
import { UserEntity } from "../common/base/users/entities/user.entity";
import { FileUploadEntity } from "../common/file-upload/entities";
import {
  Permission,
  Resource,
  Role,
  RolePermission,
  UserPermission,
  UserPrivilege,
  UserPrivilegePermission,
  UserRole,
} from "../common/roles/entities";
import { ScheduleEntity } from "../common/schedule/entities";
import { OtpCodeEntity } from "../modules/auth/entities/otp-code.entity";
import { RefreshTokenEntity } from "../modules/auth/entities/refresh-token.entity";
import { ApiKeyEntity } from "../common/api-keys/entities/api-key.entity";
import {
  HsCodeEntity,
  ItemNoEntity,
  RateEntity,
  SroEntity,
  UomEntity,
} from "../modules/lookups/entities";

/** TypeORM root connection only — EntityService lives in TenantDatabaseModule. */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>("DATABASE_URL");
        const syncFlag = config.get("TYPEORM_SYNCHRONIZE");
        const synchronize = syncFlag === true || syncFlag === "true";
        return {
          type: "postgres" as const,
          url:
            url ||
            `postgres://${config.get("DB_USER", "postgres")}:${config.get("DB_PASS", "postgres")}@${config.get("DB_HOST", "localhost")}:${config.get("DB_PORT", "5432")}/${config.get("DB_NAME", "payback_billing")}`,
          entities: [
            UserEntity,
            BusinessEntity,
            CompanyInformationEntity,
            SubscriptionEntity,
            BusinessSubscriptionEntity,
            BusinessSubscriptionHistoryEntity,
            BillingEntity,
            BillingLineItemEntity,
            StaffEntity,
            ProductEntity,
            PurchaseEntity,
            PurchaseItemEntity,
            InventoryMovementEntity,
            BusinessIntegrationEntity,
            BillingIntegrationStatusEntity,
            BusinessSubscriptionBillingEntity,
            ClientEntity,
            ClientSubscriptionPlanEntity,
            ClientSubscriptionEntity,
            ClientSubscriptionHistoryEntity,
            ClientSubscriptionBillingEntity,
            BusinessThemeEntity,
            RefreshTokenEntity,
            OtpCodeEntity,
            ApiKeyEntity,
            SettingEntity,
            Resource,
            Role,
            Permission,
            RolePermission,
            UserRole,
            UserPermission,
            UserPrivilege,
            UserPrivilegePermission,
            FileUploadEntity,
            ScheduleEntity,
            ActivityLogEntity,
            NotificationEntity,
            PushSubscriptionEntity,
            FcmDeviceTokenEntity,
            HsCodeEntity,
            RateEntity,
            ItemNoEntity,
            SroEntity,
            UomEntity,
          ],
          autoLoadEntities: true,
          synchronize,
          migrations,
          migrationsTableName: "migrations",
          migrationsRun: false,
          logging: config.get("NODE_ENV") === "development" ? ["error"] : false,
        };
      },
    }),
  ],
  providers: [MigrationsRunnerService],
})
export class DatabaseModule {}
