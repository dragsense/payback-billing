import { AfterLoad, Column, Entity } from "typeorm";
import { EFileType } from "@payback-billing/contracts";
import { uploadPublicBaseUrl } from "../../../config/storage.config";
import { GeneralBaseEntity } from "../../entities";
import { isPublicUploadFolder } from "../storage/interfaces/storage-provider.interface";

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

  /**
   * A private file (see `PUBLIC_UPLOAD_FOLDERS`) is never served as a static
   * file, so its address is always the signed-in content route — rows stored
   * with their old static url included.
   */
  @AfterLoad()
  protected usePrivateUrl() {
    if (this.id && isStoredPrivately(this.folder, this.path)) {
      this.url = privateFileUrl(this.id);
    }
  }
}

/** A file kept in our storage (not a remote url) outside the public folders. */
export function isStoredPrivately(
  folder: string | null | undefined,
  path: string | null | undefined,
): boolean {
  return (
    !!path && !/^https?:\/\//.test(path) && !isPublicUploadFolder(folder)
  );
}

export function privateFileUrl(id: string): string {
  return `${uploadPublicBaseUrl()}/api/files/${id}/content`;
}
