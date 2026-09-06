import { Module } from "@nestjs/common";
import { CustomizationModule } from "../customization";
import { PortalBootstrapController } from "./portal-bootstrap.controller";

@Module({
  imports: [CustomizationModule],
  controllers: [PortalBootstrapController],
})
export class PortalBootstrapModule {}
