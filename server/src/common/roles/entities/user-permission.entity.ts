import {
  Entity,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from "typeorm";
import { ApiProperty } from "@nestjs/swagger";
import { GeneralBaseEntity } from "../../entities";
import { UserEntity } from "../../base/users/entities/user.entity";
import { Permission } from "./permission.entity";

@Entity("user_permissions")
@Index(["userId", "permissionId"], { unique: true })
export class UserPermission extends GeneralBaseEntity {
  @ApiProperty({
    example: "550e8400-e29b-41d4-a716-446655440000",
    description: "User ID",
  })
  @Column({ type: "varchar" })
  userId: string;

  @ApiProperty({
    example: "550e8400-e29b-41d4-a716-446655440001",
    description: "Permission ID",
  })
  @Column({ type: "varchar" })
  permissionId: string;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: "userId" })
  user: UserEntity;

  @ManyToOne(() => Permission)
  @JoinColumn({ name: "permissionId" })
  permission: Permission;
}
