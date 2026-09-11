import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";
import {
  ETicketCategory,
  ETicketPriority,
  ETicketStatus,
} from "@payback-billing/contracts";
import { UserEntity } from "../../../common/base";
import { GeneralBaseEntity } from "../../../common/entities";
import { TicketReplyEntity } from "./ticket-reply.entity";

/** Production `tickets` (Payback) — a business's support request to the platform. */
@Entity("tickets")
export class TicketEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 255 })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({
    type: "enum",
    enum: ETicketStatus,
    enumName: "tickets_status_enum",
    default: ETicketStatus.OPEN,
  })
  status!: ETicketStatus;

  @Column({
    type: "enum",
    enum: ETicketPriority,
    enumName: "tickets_priority_enum",
    default: ETicketPriority.MEDIUM,
  })
  priority!: ETicketPriority;

  @Column({
    type: "enum",
    enum: ETicketCategory,
    enumName: "tickets_category_enum",
    default: ETicketCategory.GENERAL,
  })
  category!: ETicketCategory;

  @Column({ type: "uuid", nullable: true })
  assignedToUserId!: string | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "assignedToUserId" })
  assignedTo?: UserEntity | null;

  @Column({ type: "timestamptz", nullable: true })
  resolvedAt!: Date | null;

  @Column({ type: "timestamptz", nullable: true })
  closedAt!: Date | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "createdByUserId" })
  createdBy?: UserEntity;

  @OneToMany(() => TicketReplyEntity, (reply) => reply.ticket)
  replies?: TicketReplyEntity[];
}
