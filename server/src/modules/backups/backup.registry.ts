import { Injectable, NotFoundException } from "@nestjs/common";
import type { EBackupType, IBackupPreview } from "@payback-billing/contracts";

/**
 * What a module hands the backups module to have its records backed up: how
 * many there are, and the file. The module registers it on start-up and
 * mounts its routes with `createBackupController`.
 */
export type TBackupDefinition = {
  type: EBackupType;
  /** What the backup is called in its notification — "Billings backup". */
  title: (filters: Record<string, unknown>) => string;
  extension: "xlsx" | "zip";
  /**
   * Checks the filters a request came with and returns them as they are
   * stored. Throwing refuses the request.
   */
  parse?(filters: Record<string, unknown>): Record<string, unknown>;
  /** What a backup with these filters would hold. */
  preview(filters: Record<string, unknown>): Promise<IBackupPreview>;
  /** The file itself. Runs on the request for a small backup, else on the queue. */
  build(
    filters: Record<string, unknown>,
  ): Promise<{ buffer: Buffer; rowCount: number }>;
  /**
   * Where the finished file is downloaded, under the API root. Defaults to
   * the backup routes; the reports serve theirs from their own page's path.
   */
  downloadPath?(id: string): string;
};

@Injectable()
export class BackupRegistry {
  private readonly definitions = new Map<EBackupType, TBackupDefinition>();

  register(definition: TBackupDefinition): void {
    this.definitions.set(definition.type, definition);
  }

  require(type: EBackupType): TBackupDefinition {
    const definition = this.definitions.get(type);
    if (!definition) {
      throw new NotFoundException(`No backup is available for "${type}"`);
    }
    return definition;
  }
}
