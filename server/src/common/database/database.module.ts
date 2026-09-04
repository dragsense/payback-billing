import { Global, Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { UserEntity } from "../base/users/entities/user.entity";
import { OtpCodeEntity } from "../../modules/auth/entities/otp-code.entity";
import { RefreshTokenEntity } from "../../modules/auth/entities/refresh-token.entity";
import {
  DatabaseManager,
  EntityRouterService,
  EntityService,
} from "./services";

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>("DATABASE_URL");
        const synchronize =
          config.get<string>("TYPEORM_SYNCHRONIZE") === "true";
        return {
          type: "postgres" as const,
          url:
            url ||
            `postgres://${config.get("DB_USER", "postgres")}:${config.get("DB_PASS", "postgres")}@${config.get("DB_HOST", "localhost")}:${config.get("DB_PORT", "5432")}/${config.get("DB_NAME", "payback_billing")}`,
          entities: [UserEntity, RefreshTokenEntity, OtpCodeEntity],
          synchronize,
          logging: config.get("NODE_ENV") === "development" ? ["error"] : false,
        };
      },
    }),
  ],
  providers: [DatabaseManager, EntityRouterService, EntityService],
  exports: [DatabaseManager, EntityRouterService, EntityService],
})
export class DatabaseModule {}
