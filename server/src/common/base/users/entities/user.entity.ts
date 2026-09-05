import {
  BeforeInsert,
  BeforeUpdate,
  Column,
  Entity,
  OneToMany,
} from "typeorm";
import * as bcrypt from "bcrypt";
import { UserPermission } from "../../../roles/entities/user-permission.entity";
import { UserPrivilege } from "../../../roles/entities/user-privilege.entity";
import { UserRole } from "../../../roles/entities/user-role.entity";
import { GeneralBaseEntity } from "../../../entities";

/** Production `users` table — match Payback `User` columns / relations. */
@Entity("users")
export class UserEntity extends GeneralBaseEntity {
  @Column({ type: "varchar", length: 255, unique: true })
  email!: string;

  @Column({ type: "varchar", length: 100 })
  firstName!: string;

  @Column({ type: "varchar", length: 100 })
  lastName!: string;

  @Column({ type: "varchar", length: 201, nullable: true })
  fullName!: string | null;

  @Column({ type: "date", nullable: true })
  dateOfBirth!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  gender!: string | null;

  @Column({ type: "varchar", length: 100, select: false })
  password!: string;

  @Column({ type: "boolean", default: true })
  isActive!: boolean;

  @Column({ type: "boolean", default: false })
  isVerified!: boolean;

  @Column({ type: "int" })
  level!: number;

  @Column({ type: "timestamp", nullable: true })
  lastPasswordChange!: Date | null;

  @Column({ type: "text", array: true, default: [], select: false })
  passwordHistory!: string[];

  @Column({ type: "uuid", nullable: true, select: false })
  refUserId!: string | null;

  @Column({ type: "boolean", default: false })
  isPlatformOwner!: boolean;

  @Column({ type: "boolean", default: false, nullable: true })
  isAdministrative!: boolean | null;

  @OneToMany(() => UserRole, (userRole) => userRole.user)
  roles?: UserRole[];

  @OneToMany(() => UserPermission, (userPermission) => userPermission.user)
  permissions?: UserPermission[];

  @OneToMany(() => UserPrivilege, (userPrivilege) => userPrivilege.user)
  privileges?: UserPrivilege[];

  @BeforeInsert()
  @BeforeUpdate()
  syncFullName() {
    if (this.firstName || this.lastName) {
      this.fullName = `${this.firstName ?? ""} ${this.lastName ?? ""}`.trim();
    }
  }

  /**
   * Hash only when password is newly set as plain text (not already bcrypt).
   * Keeps existing production hashes login-compatible.
   */
  @BeforeInsert()
  @BeforeUpdate()
  async hashPassword() {
    if (!this.password || this.refUserId) return;
    if (this.password.startsWith("$2")) return;
    const salt = await bcrypt.genSalt();
    this.password = await bcrypt.hash(this.password, salt);
    this.lastPasswordChange = new Date();
    this.passwordHistory = [this.password, ...(this.passwordHistory || [])].slice(
      0,
      5,
    );
  }

  async comparePassword(plain: string): Promise<boolean> {
    if (!this.password) return false;
    return bcrypt.compare(plain, this.password);
  }
}
