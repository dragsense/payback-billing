import {
  EPermissionAction,
  type EDataImportType,
  type EResource,
  type TStartDataImportData,
} from "@payback-billing/contracts";
import { createElement } from "react";
import type { TranslationKey } from "~/locales";
import {
  invalidateQueriesKey,
  type MutationOpComponentProps,
  type OpConfig,
} from "~/ops";
import { dataImportsService } from "../api";
import { DataImportModal } from "../form/data-import-modal";

/**
 * The import op for one module: opens the import dialog, and its `mutate`
 * starts the run. A feature adds it to its own ops core under its own name:
 *
 *   importProducts: dataImportOp({
 *     type: EDataImportType.PRODUCTS,
 *     resource: EResource.PRODUCTS,
 *     invalidate: productKeys.all,
 *   }),
 */
export function dataImportOp(config: {
  type: EDataImportType;
  /** Importing needs the module's own create permission. */
  resource: EResource;
  /** The module's query key — refreshed when an import finishes. */
  invalidate: readonly unknown[];
  requiredFeature?: string;
  title?: TranslationKey;
  description?: TranslationKey;
}) {
  const modal = {
    type: config.type,
    title: config.title ?? `dataImports.titles.${config.type}`,
    description: config.description ?? "dataImports.description",
    onFinished: () => invalidateQueriesKey(config.invalidate),
  } as const;
  // Built once, so the dialog keeps its state between renders.
  const component = (props: MutationOpComponentProps) =>
    createElement(DataImportModal, { ...props, config: modal });

  return {
    kind: "mutation" as const,
    permission: {
      resource: config.resource,
      action: EPermissionAction.CREATE,
    },
    ...(config.requiredFeature
      ? { requiredFeature: config.requiredFeature }
      : {}),
    mutate: (vars: unknown) => {
      const { type, id, ...body } = vars as {
        type: EDataImportType;
        id: string;
      } & TStartDataImportData;
      return dataImportsService.start(type, id, body);
    },
    component,
    auto: true,
    // The dialog reports the run itself; a "started" toast would only repeat it.
    toast: false,
  } satisfies OpConfig;
}
