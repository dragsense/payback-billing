import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseNotificationsModule } from "../../common/base";
import { FileUploadModule } from "../../common/file-upload";
import { TicketEntity, TicketReplyEntity } from "./entities";
import { TicketRepliesController, TicketsController } from "./tickets.controller";
import { TicketsService } from "./tickets.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([TicketEntity, TicketReplyEntity]),
    FileUploadModule,
    BaseNotificationsModule,
  ],
  controllers: [TicketsController, TicketRepliesController],
  providers: [TicketsService],
})
export class TicketsModule {}
