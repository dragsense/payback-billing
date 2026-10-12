import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { BullModule } from "@nestjs/bull";
import { ActionModule } from "./common/actions";
import { ActivityLogsModule } from "./common/activity-logs";
import { AppBullBoardModule } from "./common/bull-board";
import { CacheModule } from "./common/cache";
import { ContextModule } from "./common/context";
import { TenantDatabaseModule } from "./common/database";
import { EmailModule as CommonEmailModule } from "./common/email";
import { EncryptionModule } from "./common/encryption";
import { EventsModule } from "./common/events";
import { FileUploadModule } from "./common/file-upload";
import { ServerGatewayModule } from "./common/gateways";
import { BrowserHtmlModule } from "./common/http";
import { LoggingModule } from "./common/logging";
import { ApiKeysModule } from "./common/api-keys";
import { RolesModule } from "./common/roles";
import { ScheduleModule } from "./common/schedule";
import { TenantModule } from "./common/tenant";
import {
  configOptions,
  getBullQueueConfig,
  isBullBoardEnabled,
} from "./config";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./modules/auth";
import { BusinessModule } from "./modules/business";
import { BusinessSubscriptionsModule } from "./modules/business-subscriptions";
import { BusinessIntegrationsModule } from "./modules/business-integrations";
import { BillingsModule } from "./modules/billings";
import { StaffModule } from "./modules/staff";
import { ProductsModule } from "./modules/products";
import { PurchasesModule } from "./modules/purchases";
import { InventoryMovementsModule } from "./modules/inventory-movements";
import { InventorySettingsModule } from "./modules/inventory-settings";
import { NumberSeriesModule } from "./modules/number-series";
import { InventoryReportsModule } from "./modules/inventory-reports";
import { DataImportsModule } from "./modules/data-imports";
import { BackupsModule } from "./modules/backups";
import { OpeningStocksModule } from "./modules/opening-stocks";
import { PayablesModule } from "./modules/payables";
import { ReceivablesModule } from "./modules/receivables";
import { SalesSettingsModule } from "./modules/sales-settings";
import { ClientReceiptsModule } from "./modules/client-receipts";
import { CashAccountsModule } from "./modules/cash-accounts";
import { PurchaseReturnsModule } from "./modules/purchase-returns";
import { StockAdjustmentsModule } from "./modules/stock-adjustments";
import { SupplierPaymentsModule } from "./modules/supplier-payments";
import { SuppliersModule } from "./modules/suppliers";
import { WarehousesModule } from "./modules/warehouses";
import { ClientsModule } from "./modules/clients";
import { BusinessFeaturesModule } from "./modules/business-features";
import { CompaniesModule } from "./modules/companies";
import { ClientSubscriptionPlansModule } from "./modules/client-subscription-plans";
import { ClientSubscriptionsModule } from "./modules/client-subscriptions";
import { BusinessThemesModule } from "./modules/business-themes";
import { ContactModule } from "./modules/contact";
import { TicketsModule } from "./modules/tickets";
import { EntitySettingsModule } from "./modules/entity-settings/entity-settings.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { LookupsModule } from "./modules/lookups";
import { ExchangeRatesModule } from "./modules/exchange-rates";
import { SearchModule } from "./modules/search";
import { SubscriptionsModule } from "./modules/subscriptions";
import { UsersModule } from "./modules/users";
import { ProfilesModule } from "./modules/profiles";
import { DashboardsModule } from "./modules/dashboards";
import { HealthController } from "./health.controller";

@Module({
  imports: [
    ConfigModule.forRoot(configOptions),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: getBullQueueConfig,
    }),
    ...(isBullBoardEnabled() ? [AppBullBoardModule.register()] : []),
    ContextModule,
    LoggingModule,
    BrowserHtmlModule,
    EncryptionModule,
    DatabaseModule,
    TenantDatabaseModule,
    TenantModule,
    CacheModule,
    RolesModule,
    CommonEmailModule,
    ServerGatewayModule,
    FileUploadModule,
    ActionModule,
    ActivityLogsModule,
    EventsModule,
    ScheduleModule,
    ApiKeysModule,
    UsersModule,
    ProfilesModule,
    BusinessModule,
    SubscriptionsModule,
    BusinessSubscriptionsModule,
    BusinessIntegrationsModule,
    BillingsModule,
    StaffModule,
    InventoryMovementsModule,
    NumberSeriesModule,
    WarehousesModule,
    InventorySettingsModule,
    ProductsModule,
    SuppliersModule,
    OpeningStocksModule,
    PurchasesModule,
    SupplierPaymentsModule,
    PayablesModule,
    ReceivablesModule,
    SalesSettingsModule,
    CashAccountsModule,
    ClientReceiptsModule,
    PurchaseReturnsModule,
    StockAdjustmentsModule,
    InventoryReportsModule,
    DataImportsModule,
    BackupsModule,
    ClientsModule,
    BusinessFeaturesModule,
    CompaniesModule,
    ClientSubscriptionPlansModule,
    ClientSubscriptionsModule,
    BusinessThemesModule,
    ContactModule,
    TicketsModule,
    LookupsModule,
    ExchangeRatesModule,
    AuthModule,
    EntitySettingsModule,
    NotificationsModule,
    DashboardsModule,
    SearchModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
