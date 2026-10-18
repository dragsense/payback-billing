import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";

export const STORAGE_PROVIDER = Symbol("STORAGE_PROVIDER");

export type StorageProvider = {
  upload(key: string, buffer: Buffer, mimeType: string): Promise<void>;
  delete(key: string): Promise<void>;
  getPublicUrl(key: string): string;
  getReadStream(key: string): Promise<Readable>;
  /** Delete from local disk when migrating from local → S3. */
  deleteLegacyLocal?(key: string): Promise<void>;
  /** Read from local disk when the row predates S3 migration. */
  getLegacyLocalReadStream?(key: string): Promise<Readable | null>;
};

/**
 * Folders served as plain public files: logos and the like, shown on
 * invoices, emails and portals to people who are not signed in, plus ticket
 * images embedded in messages. Images only (`FileValidationPipe`), under
 * random names. Every other folder is private — reached through
 * `GET /files/:id/content` by a signed-in user of the same business.
 */
export const PUBLIC_UPLOAD_FOLDERS: readonly string[] = [
  "branding",
  "business-theme",
  "companies",
  "integrations",
  "tickets",
];

export function isPublicUploadFolder(
  folder: string | null | undefined,
): boolean {
  return !!folder && PUBLIC_UPLOAD_FOLDERS.includes(folder);
}

/**
 * `uploads/{folder}/{uuid}.{ext}` — a random name, so a file can't be found
 * by guessing; the original name stays on the row.
 */
export function buildUploadKey(folder: string, originalName: string): string {
  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, "_");
  const ext = /\.([a-zA-Z0-9]{1,10})$/.exec(originalName)?.[1]?.toLowerCase();
  return `uploads/${safeFolder}/${randomUUID()}${ext ? `.${ext}` : ""}`;
}
