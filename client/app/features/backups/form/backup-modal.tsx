import type {
  EBackupType,
  IBackupPreview,
  TRequestBackupResponse,
} from "@payback-billing/contracts";
import { useEffect, useState } from "react";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import type { TranslationKey } from "~/locales";
import type { MutationOpComponentProps } from "~/ops";
import { backupsService } from "../api";
import { useBackup } from "../lib/use-backup";
import { ExistingBackup } from "../view/existing-backup";

export type BackupModalConfig = {
  type: EBackupType;
  title: TranslationKey;
};

/**
 * The backup dialog for a module with no filters of its own — everything it
 * holds goes in. One footer button, two steps: "Check records" counts them,
 * then "Download backup" makes the file. A small backup downloads at once; a
 * large one is prepared in the background and the dialog closes — the
 * notification that follows carries the link.
 */
export function BackupModal({
  config,
  isOpen,
  isPending,
  isError,
  error,
  close,
  submit,
}: MutationOpComponentProps & { config: BackupModalConfig }) {
  const { t } = useI18n();
  const { type } = config;
  const backup = useBackup(type, isOpen);
  const [preview, setPreview] = useState<IBackupPreview | null>(null);
  const [checking, setChecking] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setPreview(null);
      setPreviewError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const check = async () => {
    setChecking(true);
    setPreviewError(null);
    try {
      setPreview(await backupsService.preview(type));
    } catch (cause) {
      setPreviewError(
        cause instanceof Error ? cause.message : t("backups.checkFailed"),
      );
    } finally {
      setChecking(false);
    }
  };

  const request = () =>
    void submit({})
      .then((answer) => {
        backup.handle(answer as TRequestBackupResponse);
        close();
      })
      .catch(() => {});

  return (
    <Modal
      open={isOpen}
      title={t(config.title)}
      description={t("backups.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("backups.failed")
          : previewError
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          {preview ? (
            <Button
              type="button"
              disabled={isPending || preview.count === 0}
              onClick={request}
            >
              {isPending ? t("backups.preparing") : t("backups.download")}
            </Button>
          ) : (
            <Button type="button" disabled={checking} onClick={() => void check()}>
              {checking ? t("backups.checking") : t("backups.check")}
            </Button>
          )}
        </>
      }
    >
      <div className="grid gap-4">
        <ExistingBackup
          backup={backup.existing}
          onDownload={(path) => {
            backup.download(path);
            close();
          }}
        />
        {preview ? (
          <p
            className="rounded-xl border border-border/70 bg-muted/30 p-4 text-sm font-semibold"
            role="status"
          >
            {preview.count === 0
              ? t("backups.nothing")
              : t("backups.count", { count: preview.count })}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
