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

type EditClientPayload = {
  id: string;
  company?: ICompany | null;
};

/**
 * Edit the client's company.
 *
 * A client has exactly one — the buyer on its invoices — so this is one flat
 * fieldset rather than the per-integration tabs it used to be. The user's own
 * details are edited from the profile section.
 */
export function EditClientCompanyModal({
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
  const row = (payload ?? {}) as EditClientPayload;
  const company = row.company ?? null;

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("clients.company.editTitle")}
      description={t("clients.company.editDescription")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clients.company.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="edit-client-company-form"
            disabled={isPending}
          >
            {isPending
              ? t("clients.company.submitting")
              : t("clients.company.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={company?.id ?? row.id}
        id="edit-client-company-form"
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
        }}
        fieldConfig={{
          companyName: { label: t("clients.fields.companyName") },
          ntn: { label: t("clients.fields.ntn") },
          strn: { label: t("clients.fields.strn") },
          companyAddress: {
            type: "textarea",
            label: t("clients.fields.address"),
          },
          companyPhoneNumber: { label: t("clients.fields.phone") },
          companyEmail: { label: t("clients.fields.companyEmail") },
          bankNotes: { type: "textarea", label: t("clients.fields.bankNotes") },
          isRegistered: { label: t("clients.fields.isRegistered") },
          companyLogoId: { hidden: true },
          ...lookupPickerFieldAt(store, "companyCountry", "pickCountry", {
            label: t("clients.fields.country"),
          }),
          // A province is meaningless before a country, so it waits for one.
          ...lookupPickerFieldAt(store, "companyProvince", "pickProvince", {
            label: t("clients.fields.province"),
            disabled: (values) => !values.companyCountry,
          }),
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ id: row.id, company: values });
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            {fields.companyName}
            {fields.ntn}
            {fields.strn}
            {fields.companyAddress}
            {fields.companyPhoneNumber}
            {fields.companyEmail}
            {fields.companyCountry}
            {/* The field is generated like any other; this only keeps the
                catalogue scoped to the country above. */}
            <ProvinceScope
              form={form}
              store={store}
            >
              {fields.companyProvince}
            </ProvinceScope>
            {fields.bankNotes}
            {fields.isRegistered}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
