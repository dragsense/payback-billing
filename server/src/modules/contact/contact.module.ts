import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseBusinessModule, BaseNotificationsModule } from "../../common/base";
import { ContactController } from "./contact.controller";
import { ContactService } from "./contact.service";
import { ContactEntity } from "./entities";

@Module({
  imports: [
    TypeOrmModule.forFeature([ContactEntity]),
    BaseBusinessModule,
    BaseNotificationsModule,
  ],
  controllers: [ContactController],
  providers: [ContactService],
})
export class ContactModule {}
