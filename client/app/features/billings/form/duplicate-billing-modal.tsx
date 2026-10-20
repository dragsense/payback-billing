import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  duplicateBillingSchema,
  type ICompany,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { APP_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { useLevelRoute } from "~/lib/level-route";
import { useMaybeOp, type MutationOpComponentProps } from "~/ops";
import { billingsService } from "../api";

type DuplicatePayload = {
  id: string;
  title?: string;
  companyId?: string | null;
  company?: { companyName?: string | null } | null;
};

/**
 * Asks for the copy's title, invoice number and recipient before duplicating —
 * a copy must not reuse the source's number. The number is prefilled with the
 * next one in the sequence; clearing it lets the server assign that same
 * number. The recipient defaults to the source's and can only be changed where
 * the page store has `listCompanies`.
 */
export function DuplicateBillingModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
  store,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const toRoute = useLevelRoute();
  const row = (payload ?? {}) as DuplicatePayload;
  const [nextNumber, setNextNumber] = useState<string | null>(null);
  // Absent on business / client detail stores: the copy keeps its recipient.
  const companiesOp = useMaybeOp(store, "listCompanies");
  const canPickRecipient = companiesOp?.kind === "query";

  useEffect(() => {
    if (isOpen && companiesOp?.kind === "query")
      // Server caps `limit` at 100 (paginationQuerySchema) — more is a 400.
      companiesOp.setParams({ page: 1, limit: 100 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const companies =
    companiesOp?.kind === "query"
      ? ((companiesOp.data as IPaginatedResponse<ICompany> | undefined)?.data ??
          [])
      : [];
  const recipientOptions = useMemo(() => {
    const options = companies.map((c) => ({
      label: c.companyName || c.ntn || c.id,
      value: c.id,
    }));
    // The source's recipient stays selectable even past the first page.
    if (row.companyId && !options.some((o) => o.value === row.companyId))
      options.unshift({
        label: row.company?.companyName || row.companyId,
        value: row.companyId,
      });
    return options;
  }, [companies, row.companyId, row.company?.companyName]);

  useEffect(() => {
    if (!isOpen || !row.id) return;
    let active = true;
    setNextNumber(null);
    billingsService
      .previewInvoiceNumber()
      .then((preview) => {
        if (active) setNextNumber(preview?.invoiceNumber ?? "");
      })
      .catch(() => {
        if (active) setNextNumber("");
      });
    return () => {
      active = false;
    };
  }, [isOpen, row.id]);

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("billings.duplicate.title")}
      description={t("billings.duplicate.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("billings.duplicate.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="duplicate-billing-form"
            disabled={isPending || nextNumber === null}
          >
            {isPending
              ? t("billings.duplicate.submitting")
              : t("billings.duplicate.submit")}
          </Button>
        </>
      }
    >
      {nextNumber === null ? (
        <p className="text-sm text-muted-foreground">
          {t("billings.detail.loading")}
        </p>
      ) : (
        <SchemaForm
          key={`${row.id}-${nextNumber}`}
          id="duplicate-billing-form"
          schema={duplicateBillingSchema}
          defaultValues={{
            title: row.title
              ? `${row.title} ${t("billings.duplicate.copySuffix")}`
              : "",
            invoiceRef: nextNumber,
            companyId: row.companyId ?? undefined,
          }}
          fieldConfig={{
            title: { label: t("common.fields.title") },
            invoiceRef: {
              label: t("billings.fields.invoice"),
              placeholder: nextNumber || undefined,
            },
            companyId: canPickRecipient
              ? {
                  label: t("billings.create.recipient"),
                  options: recipientOptions,
                }
              : { hidden: true as const },
          }}
          className="grid gap-4"
          onSubmit={async (values) => {
            const result = (await submit({ id: row.id, ...values })) as
              | { id?: string }
              | undefined;
            close();
            if (result?.id) {
              navigate(
                toRoute(APP_ROUTES.BILLING_DETAIL).replace(":id", result.id),
              );
            }
          }}
        >
          {({ fields }) => (
            <>
              {fields.title}
              {fields.invoiceRef}
              {canPickRecipient ? fields.companyId : null}
            </>
          )}
        </SchemaForm>
      )}
    </Modal>
  );
}
