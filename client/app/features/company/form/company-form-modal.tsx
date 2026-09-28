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

/** The payload: the company being edited. */
type CompanyPayload = { company?: ICompany | null };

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
  const company = (payload as CompanyPayload | undefined)?.company ?? null;

  if (!isOpen || !company) return null;

  return (
    <Modal
      open={isOpen}
      title={t("companyInformation.edit.title")}
      description={t("companyInformation.edit.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("companyInformation.edit.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="company-form" disabled={isPending}>
            {isPending
              ? t("companyInformation.edit.submitting")
              : t("companyInformation.edit.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={company.id}
        id="company-form"
        schema={companyFieldsSchema}
        defaultValues={{
          companyName: company.companyName ?? "",
          ntn: company.ntn ?? null,
          strn: company.strn ?? null,
          companyAddress: company.companyAddress ?? null,
          companyPhoneNumber: company.companyPhoneNumber ?? null,
          companyCountry: company.companyCountry ?? null,
          companyProvince: company.companyProvince ?? null,
          bankNotes: company.bankNotes ?? null,
          isRegistered: company.isRegistered ?? false,
          integrationType: company.integrationType ?? null,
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
          await submit({ id: company.id, ...values });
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
            {fields.bankNotes}
            {fields.isRegistered}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
