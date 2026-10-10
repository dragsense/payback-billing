import { useState } from "react";
import { z } from "zod";
import {
  companyFieldsSchema,
  createBusinessIntegrationFormSchema,
  ESubscriptionAssignmentStatus,
  EIntegrationType,
  type IBusinessIntegration,
  type IBusinessSubscription,
  type ICompany,
  field,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { FileUpload, SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { lookupPickerFieldAt, ProvinceScope } from "~/features/lookups";
import { useOp, type MutationOpComponentProps, type OpsStore } from "~/ops";

/** The business's active plan decides which integrations it may add. */
const ACTIVE_SUBSCRIPTION_OP = "getBusinessSubscription";
/** Company logo upload — files' `uploadFile`, picked into the page store. */
const UPLOAD_OP = "uploadFile";

/**
 * The integrate form: the provider and token, plus the seller company it files
 * under.
 *
 * The company carries no tax-authority field — a seller profile's authority is
 * the integration it belongs to, so the server sets it from `type`.
 */
const FORM_SCHEMA = createBusinessIntegrationFormSchema.extend({
  company: companyFieldsSchema,
});

/** Create needs a token; edit keeps the stored one when left blank. */
const CREATE_SCHEMA = FORM_SCHEMA.extend({
  token: field(z.string().min(1).max(512), {
    type: "password",
    label: "Token",
    required: true,
    order: 3,
  }),
});

/** Create: `{ businessId }`. Edit: the integration row (has `id`). */
/** Create: `{ businessId }`. Edit: the integration row, whose `company` is
 * the seller profile the panel already loaded. */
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
  | "isRegistered";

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
      schema={isEdit ? FORM_SCHEMA : CREATE_SCHEMA}
      depth={1}
      defaultValues={{
        businessId: row.businessId,
        type: row.type ?? allowedTypes?.[0],
        token: "",
        posId: row.posId ?? "",
        company: {
          ntn: row.company?.ntn ?? null,
          strn: row.company?.strn ?? null,
          companyName: row.company?.companyName ?? "",
          companyPhoneNumber: row.company?.companyPhoneNumber ?? null,
          companyProvince: row.company?.companyProvince ?? null,
          companyCountry: row.company?.companyCountry ?? null,
          companyAddress: row.company?.companyAddress ?? null,
          companyLogoId: row.company?.companyLogoId ?? null,
          bankNotes: row.company?.bankNotes ?? null,
          isRegistered: row.company?.isRegistered ?? false,
          // Overwritten server-side from the integration's provider.
          integrationType: row.company?.integrationType ?? null,
        },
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
        // PRA files under a POS registration number; FBR has none.
        posId: {
          label: t("businesses.integrate.posId"),
          placeholder: t("businesses.integrate.posIdHint"),
          hidden: (values) => values.type !== EIntegrationType.PRA,
        },
        "company.ntn": { label: f("ntn") },
        "company.strn": { label: t("businesses.fields.strn") },
        "company.companyName": { label: f("companyName") },
        "company.companyPhoneNumber": { label: f("companyPhoneNumber") },
        "company.companyAddress": {
          type: "textarea",
          label: f("companyAddress"),
        },
        "company.bankNotes": { type: "textarea", label: f("bankNotes") },
        "company.isRegistered": { label: f("isRegistered") },
        "company.companyLogoId": { hidden: true },
        // Set from the integration's provider, so it is never asked for.
        "company.integrationType": { hidden: true },
        ...lookupPickerFieldAt(
          store,
          "company.companyCountry",
          "pickCountry",
          { label: f("companyCountry") },
        ),
        // A province is meaningless before a country, so it waits for one.
        ...lookupPickerFieldAt(store, "company.companyProvince", "pickProvince", {
          label: f("companyProvince"),
          disabled: (values) => !(values.company as Record<string, unknown> | undefined)?.companyCountry,
        }),
      }}
      className="grid gap-4"
      onSubmit={async (values) => {
        const { businessId, type, token, company } = values;
        const posId =
          type === EIntegrationType.PRA ? values.posId?.trim() || null : null;
        await submit(
          isEdit
            ? { id: row.id, company, posId, ...(token ? { token } : {}) }
            : { businessId, type, token, posId, company },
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
            {fields.posId}
            {fields["company.ntn"]}
            {fields["company.strn"]}
            {fields["company.companyName"]}
            {fields["company.companyPhoneNumber"]}
            {fields["company.companyCountry"]}
            {/* The field is generated like any other; this only keeps the
                catalogue scoped to the country above. */}
            <ProvinceScope
              form={form}
              store={store}
              prefix="company."
            >
              {fields["company.companyProvince"]}
            </ProvinceScope>
          </div>
          {fields["company.companyAddress"]}
          {canUpload ? (
            <LogoField
              store={store}
              label={f("companyLogo")}
              initialUrl={null}
              value={form.watch("company.companyLogoId") ?? null}
              onChange={(id) =>
                form.setValue("company.companyLogoId", id, {
                  shouldDirty: true,
                })
              }
            />
          ) : null}
          {fields["company.bankNotes"]}
          {fields["company.isRegistered"]}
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
