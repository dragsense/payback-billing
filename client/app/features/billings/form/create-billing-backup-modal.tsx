import { Money } from "~/components/layout-ui";
import { useEffect, useState } from "react";
import {
  EBackupType,
  EBillingStatus,
  EBillingType,
  ESubscriptionBillingCurrency,
  createBillingBackupSchema,
  type IBackupPreview,
  type TCreateBillingBackupData,
  type TRequestBackupResponse,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { Button } from "~/components/ui/button";
import { ExistingBackup, backupsService, useBackup } from "~/features/backups";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { BILLING_STATUS_KEYS, formatMoney } from "../format";

const FORM_ID = "create-billing-backup-form";
/** Mirrors `BACKUP_FILTER_ALL` in contracts — "no filter" for a select. */
const ALL = "__all__";

/**
 * Backup dialog: pick which billings go into the backup. One footer button,
 * two steps — "Check billings" counts what the filters match, then "Download
 * backup" makes the file. A small backup downloads at once; a large one is
 * prepared in the background and the dialog closes — the notification that
 * follows carries the link. Changing any filter goes back to step one.
 * A detail page opens it with `{ userId }` — or `{ companyId }` from a company's
 * own page, which is narrower — scoping the backup to those billings.
 */
export function CreateBillingBackupModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t, intlLocale } = useI18n();
  const userId = (payload as { userId?: string } | undefined)?.userId;
  const companyId = (payload as { companyId?: string } | undefined)?.companyId;
  const backup = useBackup(EBackupType.BILLINGS, isOpen);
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

  const withAll = (options: { label: string; value: string }[]) => [
    { label: t("billings.backups.filters.all"), value: ALL },
    ...options,
  ];
  const plain = (values: string[]) =>
    values.map((value) => ({ label: value.replaceAll("_", " "), value }));

  const submitLabel = !preview
    ? checking
      ? t("billings.backups.preview.checking")
      : t("billings.backups.preview.check")
    : isPending
      ? t("backups.preparing")
      : t("backups.download");

  return (
    <Modal
      open={isOpen}
      title={t("billings.backups.createTitle")}
      description={t("billings.backups.createDescription")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.backups.createFailed")
          : previewError
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            disabled={isPending || checking || preview?.count === 0}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="mb-4">
        <ExistingBackup
          backup={backup.existing}
          onDownload={(path) => {
            backup.download(path);
            close();
          }}
        />
      </div>
      <SchemaForm
        id={FORM_ID}
        schema={createBillingBackupSchema}
        defaultValues={
          { status: ALL, type: ALL, billingCurrency: ALL } as Record<
            string,
            unknown
          >
        }
        fieldConfig={{
          userId: { hidden: true },
          companyId: { hidden: true },
          status: {
            label: t("billings.backups.filters.status"),
            options: withAll(
              Object.values(EBillingStatus).map((status) => ({
                label: t(BILLING_STATUS_KEYS[status]),
                value: status,
              })),
            ),
          },
          type: {
            label: t("billings.backups.filters.type"),
            options: withAll(plain(Object.values(EBillingType))),
          },
          billingCurrency: {
            label: t("billings.backups.filters.currency"),
            options: withAll(plain(Object.values(ESubscriptionBillingCurrency))),
          },
          issueDate: { label: t("billings.backups.filters.issueDate") },
          dueDate: { label: t("billings.backups.filters.dueDate") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          const body = {
            ...values,
            ...(userId && { userId }),
            ...(companyId && { companyId }),
          } as TCreateBillingBackupData;

          // Step one: count what the filters match.
          if (!preview) {
            setChecking(true);
            setPreviewError(null);
            try {
              setPreview(
                await backupsService.preview(EBackupType.BILLINGS, body),
              );
            } catch (err) {
              setPreviewError(
                err instanceof Error
                  ? err.message
                  : t("billings.backups.preview.failed"),
              );
            } finally {
              setChecking(false);
            }
            return;
          }

          // Step two: make the backup with the checked filters — it either
          // downloads now or is on its way by notification.
          backup.handle((await submit(body)) as TRequestBackupResponse);
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            {Object.values(fields)}
            <ResetOnChange
              watch={form.watch as unknown as WatchFn}
              onChange={() => setPreview(null)}
            />
          </>
        )}
      </SchemaForm>

      {preview ? (
        <div className="mt-4 space-y-2 rounded-xl border border-border/70 bg-muted/30 p-4">
          <p className="text-sm font-semibold">
            {t("billings.backups.preview.count", { count: preview.count })}
          </p>
          {preview.count === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("billings.backups.preview.noneMatch")}
            </p>
          ) : (
            <div className="divide-y divide-border/60">
              {(preview.totals ?? []).map((row) => (
                <div
                  key={row.currency}
                  className="flex items-center justify-between gap-3 py-1.5 text-sm"
                >
                  <span className="text-muted-foreground">
                    {row.currency} ·{" "}
                    {t("billings.backups.preview.billings", { count: row.count })}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {<Money value={row.amount} currency={row.currency} />}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}

type WatchFn = (callback: () => void) => { unsubscribe: () => void };

/** Clears the preview whenever a filter changes, so "Create" needs a fresh check. */
function ResetOnChange({
  watch,
  onChange,
}: {
  watch: WatchFn;
  onChange: () => void;
}) {
  useEffect(() => {
    const sub = watch(() => onChange());
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watch]);
  return null;
}
