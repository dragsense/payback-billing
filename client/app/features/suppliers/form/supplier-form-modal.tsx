import {
  createSupplierSchema,
  ESubscriptionBillingCurrency,
  ESupplierFilerStatus,
  ESupplierStatus,
  ESupplierType,
  EIntegrationType,
  updateSupplierSchema,
  type ISupplier,
  type TCreateSupplierData,
  type TUpdateSupplierData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Modal, MODAL_LARGE_CLASS } from "~/components/layout-ui/modal";
import { FormSection, SchemaForm } from "~/components/form-ui";
import { useCurrencyFormat } from "~/features/settings";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

const CREATE_COPY = {
  title: "suppliers.create.title",
  description: "suppliers.create.description",
  submit: "suppliers.create.submit",
  submitting: "suppliers.create.submitting",
  failed: "suppliers.create.failed",
} as const;

const EDIT_COPY = {
  title: "suppliers.edit.title",
  description: "suppliers.edit.description",
  submit: "suppliers.edit.submit",
  submitting: "suppliers.edit.submitting",
  failed: "suppliers.edit.failed",
} as const;

export function isSupplier(value: unknown): value is ISupplier {
  return Boolean(
    value &&
      typeof value === "object" &&
      "id" in value &&
      "code" in value &&
      "paymentTermsDays" in value,
  );
}

/** Single create/edit supplier form — edit mode when the op passes a row. */
export function SupplierFormModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  // The opening balance starts in the Settings currency; it can be changed.
  const { currency: settingsCurrency } = useCurrencyFormat();
  const row = isSupplier(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;
  const formId = isEdit ? "edit-supplier-form" : "create-supplier-form";

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t(copy.title)}
      description={t(copy.description)}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t(copy.failed)
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending ? t(copy.submitting) : t(copy.submit)}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={row?.id ?? "create"}
        id={formId}
        schema={isEdit ? updateSupplierSchema : createSupplierSchema}
        defaultValues={{
          code: row?.code ?? null,
          name: row?.name ?? "",
          type: row?.type ?? ESupplierType.LOCAL_VENDOR,
          status: row?.status ?? ESupplierStatus.ACTIVE,
          contactPerson: row?.contactPerson ?? null,
          phone: row?.phone ?? null,
          phoneAlt: row?.phoneAlt ?? null,
          email: row?.email ?? null,
          address: row?.address ?? null,
          city: row?.city ?? null,
          province: row?.province ?? null,
          ntn: row?.ntn ?? null,
          cnic: row?.cnic ?? null,
          strn: row?.strn ?? null,
          registeredWith: row?.registeredWith ?? [],
          filerStatus: row?.filerStatus ?? ESupplierFilerStatus.UNKNOWN,
          lastAtlCheckDate: row?.lastAtlCheckDate
            ? new Date(row.lastAtlCheckDate)
            : null,
          paymentTermsDays: row?.paymentTermsDays ?? 0,
          creditLimit: row?.creditLimit ?? null,
          currency: row?.currency ?? ESubscriptionBillingCurrency.PKR,
          bankName: row?.bankName ?? null,
          accountTitle: row?.accountTitle ?? null,
          iban: row?.iban ?? null,
          openingBalance: row?.openingBalance ?? 0,
          openingBalanceCurrency: (row?.openingBalanceCurrency ??
            settingsCurrency) as ESubscriptionBillingCurrency,
        }}
        fieldConfig={{
          code: {
            label: t("suppliers.fields.code"),
            placeholder: t("suppliers.fields.codePlaceholder"),
          },
          name: { label: t("suppliers.fields.name") },
          type: {
            label: t("suppliers.fields.type"),
            options: Object.values(ESupplierType).map((value) => ({
              value,
              label: t(`suppliers.types.${value}`),
            })),
          },
          status: {
            label: t("suppliers.fields.status"),
            options: Object.values(ESupplierStatus).map((value) => ({
              value,
              label: t(`suppliers.statuses.${value}`),
            })),
          },
          contactPerson: { label: t("suppliers.fields.contactPerson") },
          phone: { label: t("suppliers.fields.phone") },
          phoneAlt: { label: t("suppliers.fields.phoneAlt") },
          email: { label: t("suppliers.fields.email") },
          address: { label: t("suppliers.fields.address") },
          city: { label: t("suppliers.fields.city") },
          province: { label: t("suppliers.fields.province") },
          ntn: { label: t("suppliers.fields.ntn") },
          cnic: { label: t("suppliers.fields.cnic") },
          strn: { label: t("suppliers.fields.strn") },
          registeredWith: {
            label: t("suppliers.fields.registeredWith"),
            options: Object.values(EIntegrationType).map((value) => ({
              value,
              label: value,
            })),
          },
          filerStatus: {
            label: t("suppliers.fields.filerStatus"),
            options: Object.values(ESupplierFilerStatus).map((value) => ({
              value,
              label: t(`suppliers.filerStatuses.${value}`),
            })),
          },
          lastAtlCheckDate: {
            label: t("suppliers.fields.lastAtlCheckDate"),
            maxDate: new Date(),
          },
          paymentTermsDays: { label: t("suppliers.fields.paymentTermsDays") },
          creditLimit: { label: t("suppliers.fields.creditLimit") },
          currency: { label: t("suppliers.fields.currency") },
          bankName: { label: t("suppliers.fields.bankName") },
          accountTitle: { label: t("suppliers.fields.accountTitle") },
          iban: { label: t("suppliers.fields.iban") },
          openingBalance: { label: t("suppliers.fields.openingBalance") },
          openingBalanceCurrency: { label: t("common.fields.currency") },
        }}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={async (values) => {
          if (row) {
            await submit({ id: row.id, ...values } as TUpdateSupplierData & {
              id: string;
            });
          } else {
            await submit(values as TCreateSupplierData);
          }
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            {/* What every supplier needs sits outside the sections. */}
            {fields.name}
            {fields.code}
            {fields.type}
            {fields.status}

            <FormSection
              title={t("suppliers.sections.contact")}
              form={form}
              names={[
                "contactPerson",
                "phone",
                "phoneAlt",
                "email",
                "address",
                "city",
                "province",
              ]}
              defaultOpen
            >
              {fields.contactPerson}
              {fields.email}
              {fields.phone}
              {fields.phoneAlt}
              <div className="sm:col-span-2">{fields.address}</div>
              {fields.city}
              {fields.province}
            </FormSection>

            <FormSection
              title={t("suppliers.sections.tax")}
              form={form}
              names={[
                "ntn",
                "cnic",
                "strn",
                "registeredWith",
                "filerStatus",
                "lastAtlCheckDate",
              ]}
              defaultOpen
            >
              {fields.ntn}
              {fields.cnic}
              {fields.strn}
              {fields.registeredWith}
              {fields.filerStatus}
              {fields.lastAtlCheckDate}
            </FormSection>

            <FormSection
              title={t("suppliers.sections.terms")}
              form={form}
              names={[
                "paymentTermsDays",
                "creditLimit",
                "currency",
                "openingBalance",
                "openingBalanceCurrency",
              ]}
            >
              {fields.paymentTermsDays}
              {fields.creditLimit}
              {fields.currency}
              {fields.openingBalance}
              {fields.openingBalanceCurrency}
            </FormSection>

            <FormSection
              title={t("suppliers.sections.bank")}
              form={form}
              names={["bankName", "accountTitle", "iban"]}
            >
              {fields.bankName}
              {fields.accountTitle}
              <div className="sm:col-span-2">{fields.iban}</div>
            </FormSection>
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
