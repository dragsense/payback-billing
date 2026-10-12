import { Injectable, NotFoundException } from "@nestjs/common";
import type { EDataImportType } from "@payback-billing/contracts";
// The file itself, not the barrel — the barrel reaches the whole app, and
// back round to the modules that register here.
import { BackupRegistry } from "../backups/backup.registry";
import type { TDataImportDefinition } from "./data-import.types";
import { buildSheet } from "./lib/workbook";

/**
 * The imports the modules offer. Each module registers its own on start-up,
 * so the importer never has to know the modules it serves.
 */
@Injectable()
export class DataImportRegistry {
  private readonly definitions = new Map<
    EDataImportType,
    TDataImportDefinition
  >();

  constructor(private readonly backups: BackupRegistry) {}

  register(definition: TDataImportDefinition): void {
    this.definitions.set(definition.type, definition);

    const { backup } = definition;
    if (!backup) return;
    this.backups.register({
      type: backup.type,
      title: () => backup.title,
      extension: "xlsx",
      preview: async () => ({ count: await backup.count() }),
      build: async () => {
        const rows = await backup.rows();
        return {
          buffer: await buildSheet(definition.noun, definition.fields, rows),
          rowCount: rows.length,
        };
      },
    });
  }

  /** A type with no definition has no mapped import — the tax template, say. */
  require(type: EDataImportType): TDataImportDefinition {
    const definition = this.definitions.get(type);
    if (!definition) {
      throw new NotFoundException(`No import is available for "${type}"`);
    }
    return definition;
  }
}
