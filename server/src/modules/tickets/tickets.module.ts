import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BaseNotificationsModule } from "../../common/base";
import { EventsModule } from "../../common/events";
import { FileUploadModule } from "../../common/file-upload";
import { TicketEntity, TicketReplyEntity } from "./entities";
import { TicketRepliesController, TicketsController } from "./tickets.controller";
import { TicketNotificationEventListener } from "./ticket-notification-event-listener.service";
import { TicketsService } from "./tickets.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([TicketEntity, TicketReplyEntity]),
    EventsModule,
    FileUploadModule,
    BaseNotificationsModule,
  ],
  controllers: [TicketsController, TicketRepliesController],
  providers: [TicketsService, TicketNotificationEventListener],
})
export class TicketsModule {}
