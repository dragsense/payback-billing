import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne } from "typeorm";
import { GeneralBaseEntity } from "../../../common/entities";
import { UserEntity } from "../../../common/base/users/entities/user.entity";
import { FileUploadEntity } from "../../../common/file-upload/entities";

/**
 * Personal details for a user account — one row per user, created lazily on
 * first read or write so no account has to be backfilled.
 *
 * Carried over from Payback's `profiles`, minus what this product has no use
 * for: the RFID tag, the emergency-contact block and the document attachments
 * were gym-floor concerns. Name, email and password stay on `users`, so each
 * field has exactly one home.
 */
@Entity("profiles")
@Index("UQ_profiles_userId", ["userId"], {
  unique: true,
  where: '"deletedAt" IS NULL',
})
export class ProfileEntity extends GeneralBaseEntity {
  @Column({ type: "uuid" })
  userId!: string;

  @OneToOne(() => UserEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user?: UserEntity;

  @Column({ type: "varchar", length: 20, nullable: true })
  phoneNumber!: string | null;

  @Column({ type: "varchar", length: 255, nullable: true })
  address!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  city!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  state!: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  zipCode!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  country!: string | null;

  @Column({ type: "uuid", nullable: true })
  imageId!: string | null;

  @ManyToOne(() => FileUploadEntity, {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "imageId" })
  image?: FileUploadEntity | null;
}
