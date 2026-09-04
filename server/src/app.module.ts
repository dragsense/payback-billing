import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ContextModule } from "./common/context";
import { DatabaseModule } from "./common/database";
import { LoggingModule } from "./common/logging";
import { configOptions } from "./config";
import { AuthModule } from "./modules/auth";
import { HealthController } from "./health.controller";

@Module({
  imports: [
    ConfigModule.forRoot(configOptions),
    ContextModule,
    LoggingModule,
    DatabaseModule,
    AuthModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
