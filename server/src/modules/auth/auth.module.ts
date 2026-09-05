import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { AuthGuard, PermissionGuard } from "../../common/auth";
import { BaseUsersModule, RolesModule } from "../../common/base";
import type { AuthConfig } from "../../config";
import { ApiKeysModule } from "../../common/api-keys";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { AuthMailService } from "./services/auth-mail.service";
import { OtpService } from "./services/otp.service";
import { TokenService } from "./services/tokens.service";

@Module({
  imports: [
    BaseUsersModule,
    RolesModule,
    ApiKeysModule,
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const auth = config.getOrThrow<AuthConfig>("auth");
        return {
          secret: auth.jwtSecret,
          signOptions: { expiresIn: auth.accessTtlSeconds },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    OtpService,
    AuthMailService,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
