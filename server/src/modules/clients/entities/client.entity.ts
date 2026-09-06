import { Column, Entity, JoinColumn, ManyToOne } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import { UserEntity } from "../../../common/base/users/entities/user.entity";

/**
 * Production `clients` table (Payback).
 * No company_information relation — company is owned by userId, same as
 * `businesses` (Payback).
 */
@Entity("clients")
export class ClientEntity extends GeneralBaseEntity {
  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE", nullable: true })
  @JoinColumn({ name: "userId" })
  user?: UserEntity | null;
}
