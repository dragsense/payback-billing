import { Global, Module } from "@nestjs/common";
import { ApiClient } from "./api-client.js";

@Global()
@Module({
  providers: [ApiClient],
  exports: [ApiClient],
})
export class ApiModule {}
