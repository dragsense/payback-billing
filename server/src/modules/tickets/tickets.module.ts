import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { FileUploadModule } from "../../common/file-upload";
import { TicketEntity, TicketReplyEntity } from "./entities";
import { TicketRepliesController, TicketsController } from "./tickets.controller";
import { TicketsService } from "./tickets.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([TicketEntity, TicketReplyEntity]),
    FileUploadModule,
  ],
  controllers: [TicketsController, TicketRepliesController],
  providers: [TicketsService],
})
export class TicketsModule {}
