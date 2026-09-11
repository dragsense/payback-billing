import { useState } from "react";
import { z } from "zod";
import {
  createBusinessIntegrationFormSchema,
  ESubscriptionAssignmentStatus,
  type EIntegrationType,
  type IBusinessIntegration,
  type IBusinessSubscription,
  field,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { FileUpload, SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps, type OpsStore } from "~/ops";

/** The business's active plan decides which integrations it may add. */
const ACTIVE_SUBSCRIPTION_OP = "getBusinessSubscription";
/** Company logo upload — files' `uploadFile`, picked into the page store. */
const UPLOAD_OP = "uploadFile";

/** Create needs a token; edit keeps the stored one when left blank. */
const CREATE_SCHEMA = createBusinessIntegrationFormSchema.extend({
  token: field(z.string().min(1).max(512), {
    type: "password",
    label: "Token",
    required: true,
    order: 3,
  }),
});

/** Create: `{ businessId }`. Edit: the integration row (has `id`). */
type IntegratePayload = { businessId: string } & Partial<IBusinessIntegration>;

type IntegrationFieldKey =
  | "ntn"
  | "companyName"
  | "companyPhoneNumber"
  | "companyProvince"
  | "companyCountry"
  | "companyAddress"
  | "companyLogo"
  | "bankNotes"
  | "isRegistered"
  | "isEnabled";

export function IntegrateModal(props: MutationOpComponentProps) {
  const { t } = useI18n();
  const { isOpen, payload, isError, error, close, isPending, store } = props;
  const row = (payload ?? {}) as IntegratePayload;
  const isEdit = Boolean(row.id);
  const hasActiveSubscription = Boolean(
    store.config.ops[ACTIVE_SUBSCRIPTION_OP],
  );

  if (!isOpen || !row.businessId) return null;

  return (
    <Modal
      open={isOpen}
      title={isEdit ? t("businesses.integrate.editTitle") : t("businesses.integrate.title")}
      description={t("businesses.integrate.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.integrate.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="integrate-form" disabled={isPending}>
            {isPending
              ? t("businesses.integrate.submitting")
              : isEdit
                ? t("common.actions.save")
                : t("businesses.integrate.submit")}
          </Button>
        </>
      }
    >
      {!isEdit && hasActiveSubscription ? (
        <IntegrateFormForPlan {...props} row={row} />
      ) : (
        <IntegrateForm {...props} row={row} />
      )}
    </Modal>
  );
}

/**
 * Mounted only when the store carries `getBusinessSubscription`, so the
 * `useOp` lookup is safe; limits the provider options to the active plan's
 * `integrationTypes`.
 */
function IntegrateFormForPlan(
  props: MutationOpComponentProps & { row: IntegratePayload },
) {
  const { t } = useI18n();
  const activeOp = useOp(props.store, ACTIVE_SUBSCRIPTION_OP);
  const active =
    activeOp.kind === "query"
      ? (activeOp.data as IBusinessSubscription | null | undefined)
      : undefined;
  const allowed =
    active?.status === ESubscriptionAssignmentStatus.ACTIVE
      ? (active.subscription?.integrationTypes ?? [])
      : [];

  if (allowed.length === 0) {
    return (
      <p className="text-sm text-destructive">
        {t("businesses.integrate.notAllowedByPlan")}
      </p>
    );
  }

  return <IntegrateForm {...props} allowedTypes={allowed} />;
}

function IntegrateForm({
  submit,
  close,
  store,
  row,
  allowedTypes,
}: MutationOpComponentProps & {
  row: IntegratePayload;
  allowedTypes?: EIntegrationType[];
}) {
  const { t } = useI18n();
  const isEdit = Boolean(row.id);
  const canUpload = Boolean(store.config.ops[UPLOAD_OP]);
  const f = (key: IntegrationFieldKey) => t(`businesses.integrate.fields.${key}`);

  return (
    <SchemaForm
      id="integrate-form"
      schema={isEdit ? createBusinessIntegrationFormSchema : CREATE_SCHEMA}
      defaultValues={{
        businessId: row.businessId,
        type: row.type ?? allowedTypes?.[0],
        token: "",
        ntn: row.ntn ?? "",
        companyName: row.companyName ?? "",
        companyPhoneNumber: row.companyPhoneNumber ?? "",
        companyProvince: row.companyProvince ?? "",
        companyCountry: row.companyCountry ?? "",
        companyAddress: row.companyAddress ?? "",
        companyLogoId: row.companyLogoId ?? null,
        bankNotes: row.bankNotes ?? "",
        isRegistered: row.isRegistered ?? false,
        isEnabled: row.isEnabled ?? true,
      }}
      fieldConfig={{
        type: {
          label: t("businesses.integrate.provider"),
          disabled: isEdit,
          ...(allowedTypes
            ? {
                options: allowedTypes.map((value) => ({ label: value, value })),
              }
            : {}),
        },
        token: {
          label: t("businesses.integrate.token"),
          placeholder: isEdit ? t("businesses.integrate.tokenKeep") : undefined,
        },
        ntn: { label: f("ntn") },
        companyName: { label: f("companyName") },
        companyPhoneNumber: { label: f("companyPhoneNumber") },
        companyProvince: { label: f("companyProvince") },
        companyCountry: { label: f("companyCountry") },
        companyAddress: { label: f("companyAddress") },
        bankNotes: { label: f("bankNotes") },
        isRegistered: { label: f("isRegistered") },
        isEnabled: { label: f("isEnabled") },
      }}
      className="grid gap-4"
      onSubmit={async (values) => {
        const { businessId, type, token, ...profile } = values;
        await submit(
          isEdit
            ? { id: row.id, ...profile, ...(token ? { token } : {}) }
            : { businessId, type, token, ...profile },
        );
        close();
      }}
    >
      {({ fields, form }) => (
        <>
          {fields.businessId}
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.type}
            {fields.token}
            {fields.ntn}
            {fields.companyName}
            {fields.companyPhoneNumber}
            {fields.companyProvince}
            {fields.companyCountry}
          </div>
          {fields.companyAddress}
          {canUpload ? (
            <LogoField
              store={store}
              label={f("companyLogo")}
              initialUrl={row.companyLogo?.url ?? null}
              value={form.watch("companyLogoId") ?? null}
              onChange={(id) =>
                form.setValue("companyLogoId", id, { shouldDirty: true })
              }
            />
          ) : null}
          {fields.bankNotes}
          <div className="flex flex-wrap gap-6">
            {fields.isRegistered}
            {fields.isEnabled}
          </div>
        </>
      )}
    </SchemaForm>
  );
}

/** Mounted only when the store carries `uploadFile`, so the lookup is safe. */
function LogoField({
  store,
  label,
  initialUrl,
  value,
  onChange,
}: {
  store: OpsStore;
  label: string;
  initialUrl: string | null;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const upload = useOp(store, UPLOAD_OP);
  const [url, setUrl] = useState(initialUrl);

  if (upload.kind !== "mutation") return null;

  return (
    <div className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <FileUpload
        value={value && url ? ({ url, name: label, mimeType: "image/*" } as never) : null}
        acceptedTypes={["image/png", "image/jpeg", "image/webp", "image/svg+xml"]}
        maxSizeInMB={2}
        disabled={upload.isPending}
        onChange={(file) => {
          if (!file) {
            onChange(null);
            setUrl(null);
            return;
          }
          void upload
            .run({ file, folder: "integrations" })
            .then((result) => {
              const { id, url: next } = result as { id: string; url: string };
              onChange(id);
              setUrl(next);
            })
            .catch(() => {});
        }}
      />
    </div>
  );
}
