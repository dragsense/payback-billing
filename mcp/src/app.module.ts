import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ApiModule } from "./common/api/api.module.js";
import { mcpConfig } from "./config/index.js";
import { TransportModule } from "./modules/transport/index.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [mcpConfig],
    }),
    ApiModule,
    TransportModule,
  ],
})
export class AppModule {}
