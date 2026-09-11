import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { UserEntity } from "../../../common/base";
import { GeneralBaseEntity } from "../../../common/entities";
import { TicketEntity } from "./ticket.entity";

/** Production `ticket_replies` (Payback). `isInternal` = platform-only note. */
@Entity("ticket_replies")
export class TicketReplyEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  ticketId!: string;

  @ManyToOne(() => TicketEntity, (ticket) => ticket.replies, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "ticketId" })
  ticket?: TicketEntity;

  @Column({ type: "text" })
  message!: string;

  @Column({ type: "boolean", default: false })
  isInternal!: boolean;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "createdByUserId" })
  createdBy?: UserEntity;
}
