import {
  EPermissionAction,
  EUserLevels,
  type EBackupType,
  type EResource,
} from "@payback-billing/contracts";
import { createElement, type ComponentType } from "react";
import type { TranslationKey } from "~/locales";
import type { MutationOpComponentProps, OpConfig } from "~/ops";
import { backupsService } from "../api";
import { BackupModal } from "../form/backup-modal";

/**
 * The backup op for one module: opens the backup dialog, and its `mutate`
 * asks for the backup with the dialog's filters. A feature adds it to its
 * own ops core under its own name:
 *
 *   backupProducts: backupOp({
 *     type: EBackupType.PRODUCTS,
 *     resource: EResource.PRODUCTS,
 *   }),
 *
 * A module whose backup has filters passes its own dialog as `component`.
 */
export function backupOp(config: {
  type: EBackupType;
  /** Backing up needs the module's own read permission. */
  resource: EResource;
  requiredFeature?: string;
  title?: TranslationKey;
  component?: ComponentType<MutationOpComponentProps>;
}) {
  const modal = {
    type: config.type,
    title: config.title ?? `backups.titles.${config.type}`,
  } as const;
  // Built once, so the dialog keeps its state between renders.
  const component =
    config.component ??
    ((props: MutationOpComponentProps) =>
      createElement(BackupModal, { ...props, config: modal }));

  return {
    kind: "mutation" as const,
    // Matches the server's `MaxUserLevel(STAFF)`: a backup is the whole
    // business's records, so a client never gets the button.
    allowedUserLevels: [
      EUserLevels.PLATFORM_OWNER,
      EUserLevels.SUPER_ADMIN,
      EUserLevels.ADMIN,
      EUserLevels.STAFF,
    ],
    permission: {
      resource: config.resource,
      action: EPermissionAction.READ,
    },
    ...(config.requiredFeature
      ? { requiredFeature: config.requiredFeature }
      : {}),
    mutate: (vars: unknown) =>
      backupsService.request(
        config.type,
        (vars ?? {}) as Record<string, unknown>,
      ),
    component,
    auto: true,
    // The dialog says what happened — downloading, or on its way by notification.
    toast: false,
  } satisfies OpConfig;
}
