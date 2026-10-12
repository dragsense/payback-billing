import { Download, Upload } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { useMaybeOp, type OpsStore } from "~/ops";

/**
 * The two page-header buttons a module with an import gets: Import opens the
 * mapping dialog, Backup opens the backup dialog — every record as a sheet
 * the import reads back.
 */
export function ImportBackupActions({
  store,
  importOp,
  backupOp,
}: {
  store: OpsStore;
  /** The name the page's ops pack gives its `dataImportOp`. */
  importOp: string;
  /** The name it gives its `backupOp`. */
  backupOp: string;
}) {
  const { t } = useI18n();
  const op = useMaybeOp(store, importOp);
  const backup = useMaybeOp(store, backupOp);

  return (
    <>
      {op?.allowed ? (
        <Button type="button" variant="outline" onClick={() => op.open()}>
          <Upload className="size-4" />
          {t("dataImports.actions.import")}
        </Button>
      ) : null}
      {backup?.allowed ? (
        <Button type="button" variant="outline" onClick={() => backup.open()}>
          <Download className="size-4" />
          {t("backups.action")}
        </Button>
      ) : null}
    </>
  );
}
