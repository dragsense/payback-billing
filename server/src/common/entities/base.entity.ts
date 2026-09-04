import {
  Column,
  CreateDateColumn,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";

/** Production `GeneralBaseEntity` columns — table names stay Payback. */
export abstract class GeneralBaseEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @CreateDateColumn({ type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ type: "timestamptz" })
  updatedAt!: Date;

  @Index()
  @Column({ type: "uuid", nullable: true })
  tenantId: string | null = null;

  @Column({ type: "uuid", nullable: true })
  createdByUserId!: string | null;

  @Column({ type: "uuid", nullable: true })
  updatedByUserId!: string | null;

  @Column({ type: "uuid", nullable: true })
  deletedByUserId!: string | null;

  @Column({ type: "timestamptz", nullable: true })
  deletedAt!: Date | null;
}
