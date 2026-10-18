import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import {
  AuthGuard,
  BusinessAccessGuard,
  FeatureAccessGuard,
  PermissionGuard,
} from "../../common/auth";
import {
  BaseBusinessModule,
  BaseSettingsModule,
  BaseUsersModule,
  RolesModule,
} from "../../common/base";
import type { AuthConfig } from "../../config";
import { ApiKeysModule } from "../../common/api-keys";
import { RateLimitGuard } from "../../common/security";
import { BusinessSubscriptionsModule } from "../business-subscriptions";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { AuthMailService } from "./services/auth-mail.service";
import { OtpService } from "./services/otp.service";
import { TokenService } from "./services/tokens.service";
import { TrustedDeviceService } from "./services/trusted-device.service";
import { TwoFactorService } from "./services/two-factor.service";

@Module({
  imports: [
    BaseUsersModule,
    BaseBusinessModule,
    BaseSettingsModule,
    RolesModule,
    ApiKeysModule,
    BusinessSubscriptionsModule,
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
    TwoFactorService,
    TrustedDeviceService,
    AuthMailService,
    // First: a flood is refused before any lookup is spent on it.
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_GUARD, useClass: BusinessAccessGuard },
    // After the portal check: a closed portal is the more useful refusal.
    { provide: APP_GUARD, useClass: FeatureAccessGuard },
  ],
  // TokenService: the business routes sign the "open business" link token.
  // TwoFactorService: the business routes look after a business admin's methods.
  exports: [AuthService, TokenService, TwoFactorService],
})
export class AuthModule {}
