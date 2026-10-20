import {
  companyFieldsSchema,
  type ICompany,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { lookupPickerFieldAt, ProvinceScope } from "~/features/lookups";
import type { MutationOpComponentProps } from "~/ops";
import { canUploadCompanyLogo, CompanyLogoField } from "./company-logo-field";

/**
 * The payload: the company being edited — or, to create one, the business it
 * is created for (no `company`).
 */
type CompanyPayload = { company?: ICompany | null; businessId?: string };

/**
 * Edit a company on its own endpoint (`PATCH /companies/:id`).
 *
 * A company belongs to a business, a client or an integration, but it is edited
 * here in every case — the NTN rules are the company's own, so putting the form
 * anywhere else means each owner re-implementing them.
 */
export function CompanyFormModal({
  store,
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const { company = null, businessId } =
    (payload as CompanyPayload | undefined) ?? {};
  // Create mode: a business that has no company yet.
  const isCreate = !company && Boolean(businessId);
  const copy = isCreate
    ? {
        title: t("companyInformation.create.title"),
        description: t("companyInformation.create.description"),
        failed: t("companyInformation.create.failed"),
        submit: t("companyInformation.create.submit"),
        submitting: t("companyInformation.create.submitting"),
      }
    : {
        title: t("companyInformation.edit.title"),
        description: t("companyInformation.edit.description"),
        failed: t("companyInformation.edit.failed"),
        submit: t("companyInformation.edit.submit"),
        submitting: t("companyInformation.edit.submitting"),
      };

  if (!isOpen || (!company && !isCreate)) return null;

  return (
    <Modal
      open={isOpen}
      title={copy.title}
      description={copy.description}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : copy.failed
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="company-form" disabled={isPending}>
            {isPending ? copy.submitting : copy.submit}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={company?.id ?? `new-${businessId}`}
        id="company-form"
        schema={companyFieldsSchema}
        defaultValues={{
          companyName: company?.companyName ?? "",
          ntn: company?.ntn ?? null,
          strn: company?.strn ?? null,
          companyAddress: company?.companyAddress ?? null,
          companyPhoneNumber: company?.companyPhoneNumber ?? null,
          companyEmail: company?.companyEmail ?? null,
          companyCountry: company?.companyCountry ?? null,
          companyProvince: company?.companyProvince ?? null,
          bankNotes: company?.bankNotes ?? null,
          isRegistered: company?.isRegistered ?? false,
          integrationType: company?.integrationType ?? null,
          companyLogoId: company?.companyLogoId ?? null,
        }}
        fieldConfig={{
          companyName: { label: t("companyInformation.fields.companyName") },
          ntn: { label: t("companyInformation.fields.ntnOrCnic") },
          strn: { label: t("businesses.fields.strn") },
          companyAddress: {
            type: "textarea",
            label: t("companyInformation.fields.address"),
          },
          companyPhoneNumber: {
            label: t("companyInformation.fields.phone"),
          },
          companyEmail: {
            label: t("companyInformation.fields.email"),
          },
          bankNotes: {
            type: "textarea",
            label: t("companyInformation.fields.bankNotes"),
          },
          isRegistered: {
            label: t("companyInformation.fields.isRegistered"),
          },
          companyLogoId: { hidden: true },
          ...lookupPickerFieldAt(store, "companyCountry", "pickCountry", {
            label: t("companyInformation.fields.country"),
          }),
          // A province is meaningless before a country, so it waits for one.
          ...lookupPickerFieldAt(store, "companyProvince", "pickProvince", {
            label: t("companyInformation.fields.province"),
            disabled: (values) => !values.companyCountry,
          }),
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit(
            company ? { id: company.id, ...values } : { businessId, ...values },
          );
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.companyName}
              {fields.companyPhoneNumber}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.companyEmail}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.ntn}
              {fields.strn}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.companyCountry}
              {/* The field is generated like any other; this only keeps the
                  catalogue scoped to the country beside it. */}
              <ProvinceScope form={form} store={store}>
                {fields.companyProvince}
              </ProvinceScope>
            </div>
            {fields.companyAddress}
            {canUploadCompanyLogo(store) ? (
              <CompanyLogoField
                store={store}
                label={t("businesses.integrate.fields.companyLogo")}
                initialUrl={company?.companyLogo?.url ?? null}
                value={form.watch("companyLogoId") ?? null}
                onChange={(id) =>
                  form.setValue("companyLogoId", id, { shouldDirty: true })
                }
              />
            ) : null}
            {fields.bankNotes}
            {fields.isRegistered}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
