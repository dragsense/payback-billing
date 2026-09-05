import { Column, Entity } from "typeorm";
import { EActivityStatus, EActivityType } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../entities";

@Entity("activity_logs")
export class ActivityLogEntity extends GeneralBaseEntity {
  @Column({ type: "text" })
  description!: string;

  @Column({
    type: "enum",
    enum: EActivityType,
    default: EActivityType.READ,
  })
  type!: EActivityType;

  @Column({
    type: "enum",
    enum: EActivityStatus,
    default: EActivityStatus.SUCCESS,
  })
  status!: EActivityStatus;

  @Column({ type: "varchar", length: 45, nullable: true })
  ipAddress?: string;

  @Column({ type: "text", nullable: true })
  userAgent?: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  endpoint?: string;

  @Column({ type: "varchar", length: 10, nullable: true })
  method?: string;

  @Column({ type: "int", nullable: true })
  statusCode?: number;

  @Column({ type: "jsonb", nullable: true })
  metadata?: Record<string, unknown>;

  @Column({ type: "text", nullable: true })
  errorMessage?: string;
}
