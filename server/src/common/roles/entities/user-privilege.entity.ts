import {
  Entity,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from "typeorm";
import { ApiProperty } from "@nestjs/swagger";
import { GeneralBaseEntity } from "../../entities";
import { UserEntity } from "../../base/users/entities/user.entity";
import { UserPrivilegePermission } from "./user-privilege-permission.entity";

@Entity("user_privileges")
@Index(["userId"], { unique: false })
export class UserPrivilege extends GeneralBaseEntity {
  @ApiProperty({
    example: "550e8400-e29b-41d4-a716-446655440000",
    description: "User ID",
  })
  @Column({ type: "varchar" })
  userId: string;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  @OneToMany(
    () => UserPrivilegePermission,
    (userPrivilegePermission) => userPrivilegePermission.userPrivilege,
  )
  permissions: UserPrivilegePermission[];
}
