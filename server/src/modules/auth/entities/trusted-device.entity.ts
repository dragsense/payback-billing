import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { UserEntity } from "../../../common/base";

/**
 * A browser a user chose to remember at the second sign-in step. The table
 * predates the base entity's tenant/soft-delete columns, so it maps its own.
 * `deviceId` is the SHA-256 of the cookie's token — never the token itself.
 * It lasts `createdAt` + the user's remember period; `updatedAt` is last use.
 */
@Entity("auth_trusted_devices")
export class TrustedDeviceEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Index()
  @Column({ type: "varchar", length: 200 })
  deviceId!: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  deviceName!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  ipAddress!: string | null;

  @Column({ type: "text", nullable: true })
  userAgent!: string | null;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt!: Date;

  @Column({ type: "uuid", nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user?: UserEntity;
}
