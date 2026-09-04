import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
} from "typeorm";
import { UserEntity } from "../../../common/base";
import { GeneralBaseEntity } from "../../../common/entities";

@Entity("auth_otp_codes")
export class OtpCodeEntity extends GeneralBaseEntity {
  @Index()
  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user!: UserEntity;

  @Column({ type: "varchar", length: 10 })
  code!: string;

  @Column({ type: "varchar", length: 30 })
  purpose!: string;

  @Index()
  @Column({ type: "varchar", length: 200, nullable: true })
  deviceId!: string | null;

  @Column({ type: "timestamptz" })
  expiresAt!: Date;

  @Column({ type: "boolean", default: false })
  isUsed!: boolean;
}
