import { AfterLoad, Column, Entity, Index } from "typeorm";
import {
  ENotificationPriority,
  ENotificationType,
} from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../../entities";

/** Production table `notifications` — recipient user lives in `entityId`. */
@Entity("notifications")
export class NotificationEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 255 })
  title!: string;

  @Column({ type: "text" })
  message!: string;

  @Column({ type: "varchar", length: 32, default: ENotificationType.INFO })
  type!: ENotificationType;

  @Column({ type: "varchar", length: 32, default: ENotificationPriority.NORMAL })
  priority!: ENotificationPriority;

  /** Recipient user id (production column; contracts expose as `recipientId`). */
  @Index()
  @Column({ type: "varchar", nullable: true })
  entityId!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  entityType!: string | null;

  @Column({ type: "jsonb", nullable: true })
  metadata!: Record<string, unknown> | null;

  @Column({ type: "boolean", default: false })
  isRead!: boolean;

  @Column({ type: "varchar", length: 255, nullable: true })
  emailSubject!: string | null;

  @Column({ type: "text", nullable: true })
  htmlContent!: string | null;

  /** Contracts alias — not a DB column. */
  recipientId!: string;

  @AfterLoad()
  hydrateRecipientAlias(): void {
    this.recipientId = this.entityId ?? "";
  }
}
