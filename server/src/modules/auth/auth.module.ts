import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthGuard } from "../../common/auth";
import { BaseUsersModule } from "../../common/base";
import { MailModule } from "../../common/email";
import type { AuthConfig } from "../../config";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { OtpCodeEntity } from "./entities/otp-code.entity";
import { RefreshTokenEntity } from "./entities/refresh-token.entity";
import { OtpService } from "./services/otp.service";
import { TokenService } from "./services/tokens.service";

@Module({
  imports: [
    BaseUsersModule,
    MailModule,
    TypeOrmModule.forFeature([RefreshTokenEntity, OtpCodeEntity]),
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
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
