import { useState } from "react";
import type { z } from "zod";
import {
  createBusinessSchema,
  updateBusinessSchema,
  type ESubscriptionFeatures,
  type IBusiness,
  type ICompanyInformation,
  type TCreateBusinessData,
  type ICreateBusinessResponse,
  type TUpdateBusinessData,
} from "@payback-billing/contracts";
import { FEATURE_OPTIONS, toggleInList } from "~/features/subscription";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { CredentialModal } from "./credential-modal";

/**
 * The row the op hands us: the business plus the relations already loaded by
 * the page (`user` on `getBusiness`, company information from its own op).
 */
type BusinessDetail = IBusiness & {
  companyInformation?: ICompanyInformation | null;
};

const CREATE_COPY = {
  title: "businesses.create.title",
  description: "businesses.create.description",
  submit: "businesses.create.submit",
  submitting: "businesses.create.submitting",
  failed: "businesses.create.failed",
} as const;

const EDIT_COPY = {
  title: "businesses.edit.title",
  description: "businesses.edit.description",
  submit: "businesses.edit.submit",
  submitting: "businesses.edit.submitting",
  failed: "businesses.edit.failed",
} as const;

function isBusiness(value: unknown): value is BusinessDetail {
  return Boolean(
    value && typeof value === "object" && "id" in value && "name" in value,
  );
}

/**
 * API rows carry `null` for unset fields; the optional schema fields want them
 * absent. Dropping nulls wholesale keeps this independent of which fields the
 * nested schemas happen to define — nothing here to drift when they change.
 */
function withoutNulls<T extends Record<string, unknown>>(
  row: T | null | undefined,
): Partial<T> {
  if (!row) return {};
  return Object.fromEntries(
    Object.entries(row).filter(([, value]) => value !== null),
  ) as Partial<T>;
}

/** One form for create and edit — edit mode when the op passes a row. */
export function BusinessFormModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
    businessName: string;
    subdomain: string | null;
  } | null>(null);

  const row = isBusiness(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;

  /**
   * `user` and `companyInformation` arrive on the row, so the nested shape maps
   * straight onto the API body. The row is API-typed and the form is
   * schema-typed, so this takes one cast at the boundary — rather than a
   * per-field default map that would silently drift as the schemas change.
   */
  const defaultValues = {
    name: row?.name ?? "",
    subdomain: row?.subdomain ?? "",
    includeFeatures: row?.includeFeatures ?? [],
    excludeFeatures: row?.excludeFeatures ?? [],
    user: withoutNulls(row?.user),
    companyInformation: withoutNulls(row?.companyInformation),
  } as unknown as Partial<
    | z.output<typeof createBusinessSchema>
    | z.output<typeof updateBusinessSchema>
  >;

  if (!isOpen && !credentials) return null;

  return (
    <>
      {isOpen ? (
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
              <Button type="submit" form="business-form" disabled={isPending}>
                {isPending ? t(copy.submitting) : t(copy.submit)}
              </Button>
            </>
          }
        >
          <SchemaForm
            key={row?.id ?? "create"}
            id="business-form"
            schema={isEdit ? updateBusinessSchema : createBusinessSchema}
            depth={1}
            defaultValues={defaultValues}
            fieldConfig={{
              name: { label: t("businesses.fields.businessName") },
              subdomain: { label: t("businesses.fields.subdomain") },
              includeFeatures: { hidden: true },
              excludeFeatures: { hidden: true },
              "user.firstName": {
                label: t("businesses.fields.ownerFirstName"),
              },
              "user.lastName": {
                label: t("businesses.fields.ownerLastName"),
              },
              "user.email": { label: t("businesses.fields.ownerEmail") },
              "user.gender": { hidden: true },
              "user.dateOfBirth": { hidden: true },
              "companyInformation.companyName": {
                label: t("businesses.fields.companyName"),
              },
              "companyInformation.ntn": {
                label: t("businesses.fields.ntn"),
                placeholder: t("businesses.fields.ntnPlaceholder"),
              },
              "companyInformation.strn": {
                label: t("businesses.fields.strn"),
              },
              "companyInformation.companyAddress": {
                label: t("businesses.fields.address"),
              },
              "companyInformation.companyPhoneNumber": {
                label: t("businesses.fields.phone"),
              },
              "companyInformation.companyProvince": {
                label: t("businesses.fields.province"),
              },
              "companyInformation.companyCountry": {
                label: t("businesses.fields.country"),
              },
              "companyInformation.bankNotes": {
                label: t("businesses.fields.bankNotes"),
              },
              "companyInformation.isRegistered": {
                label: t("businesses.fields.isRegistered"),
              },
              "companyInformation.companyLogoId": { hidden: true },
            }}
            className="grid gap-4"
            onSubmit={async (values) => {
              if (row) {
                await submit({
                  id: row.id,
                  ...values,
                } as TUpdateBusinessData & { id: string });
                close();
                return;
              }

              const result = (await submit(
                values as TCreateBusinessData,
              )) as ICreateBusinessResponse;
              close();
              setCredentials({
                email: result.credentials.email,
                password: result.credentials.password,
                businessName: values.name ?? "",
                subdomain: values.subdomain ?? null,
              });
            }}
          >
            {({ fields, form }) => (
              <>
                {fields.name}
                {fields.subdomain}
                <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                  {fields["user.firstName"]}
                  {fields["user.lastName"]}
                </div>
                {fields["user.email"]}

                <fieldset className="grid gap-3 rounded-lg border border-border/60 p-3">
                  <legend className="px-1 text-sm font-medium">
                    {t("businesses.create.companyInformation")}
                  </legend>
                  {fields["companyInformation.companyName"]}
                  {fields["companyInformation.ntn"]}
                  {fields["companyInformation.strn"]}
                  {fields["companyInformation.companyAddress"]}
                  {fields["companyInformation.companyPhoneNumber"]}
                  <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                    {fields["companyInformation.companyProvince"]}
                    {fields["companyInformation.companyCountry"]}
                  </div>
                  {fields["companyInformation.bankNotes"]}
                  {fields["companyInformation.isRegistered"]}
                </fieldset>

                <FeaturePickers
                  includeFeatures={form.watch("includeFeatures") ?? []}
                  excludeFeatures={form.watch("excludeFeatures") ?? []}
                  onIncludeChange={(next) =>
                    form.setValue("includeFeatures", next, {
                      shouldValidate: true,
                    })
                  }
                  onExcludeChange={(next) =>
                    form.setValue("excludeFeatures", next, {
                      shouldValidate: true,
                    })
                  }
                />
              </>
            )}
          </SchemaForm>
        </Modal>
      ) : null}

      {credentials ? (
        <CredentialModal
          open
          email={credentials.email}
          password={credentials.password}
          businessName={credentials.businessName}
          subdomain={credentials.subdomain}
          onClose={() => setCredentials(null)}
        />
      ) : null}
    </>
  );
}

function FeaturePickers({
  includeFeatures,
  excludeFeatures,
  onIncludeChange,
  onExcludeChange,
}: {
  includeFeatures: ESubscriptionFeatures[];
  excludeFeatures: ESubscriptionFeatures[];
  onIncludeChange: (next: ESubscriptionFeatures[]) => void;
  onExcludeChange: (next: ESubscriptionFeatures[]) => void;
}) {
  const { t } = useI18n();

  return (
    <>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">
          {t("businesses.fields.includeFeatures")}
        </legend>
        <p className="text-xs text-muted-foreground">
          {t("businesses.fields.includeFeaturesHint")}
        </p>
        <div className="flex flex-wrap gap-3">
          {FEATURE_OPTIONS.map((opt) => (
            <label
              key={`inc-${opt.value}`}
              className="flex items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                checked={includeFeatures.includes(opt.value)}
                onChange={(e) =>
                  onIncludeChange(
                    toggleInList(includeFeatures, opt.value, e.target.checked),
                  )
                }
              />
              {t(opt.labelKey)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">
          {t("businesses.fields.excludeFeatures")}
        </legend>
        <p className="text-xs text-muted-foreground">
          {t("businesses.fields.excludeFeaturesHint")}
        </p>
        <div className="flex flex-wrap gap-3">
          {FEATURE_OPTIONS.map((opt) => (
            <label
              key={`exc-${opt.value}`}
              className="flex items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                checked={excludeFeatures.includes(opt.value)}
                onChange={(e) =>
                  onExcludeChange(
                    toggleInList(excludeFeatures, opt.value, e.target.checked),
                  )
                }
              />
              {t(opt.labelKey)}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
