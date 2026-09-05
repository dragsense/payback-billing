import { Column, Entity } from "typeorm";
import { EFileType } from "@payback-billing/contracts";
import { GeneralBaseEntity } from "../../entities";

@Entity("uploaded_files")
export class FileUploadEntity extends GeneralBaseEntity {
  @Column()
  name!: string;

  @Column()
  originalName!: string;

  @Column({ default: "" })
  mimeType!: string;

  @Column({ type: "enum", enum: EFileType, default: EFileType.OTHER })
  type!: EFileType;

  @Column({ type: "bigint", default: 0 })
  size!: number;

  @Column({ nullable: true })
  path!: string;

  @Column({ default: "general" })
  folder!: string;

  @Column()
  url!: string;
}
