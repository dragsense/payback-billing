import { useState } from "react";
import type { z } from "zod";
import {
  createBusinessSchema,
  updateBusinessSchema,
  type ESubscriptionFeatures,
  type IBusiness,
  type ICompany,
  type TCreateBusinessData,
  type ICreateBusinessResponse,
  type TUpdateBusinessData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { FormSection } from "~/components/form-ui/form-section";
import { useI18n } from "~/hooks";
import { genderOptions } from "~/features/user/form/gender-options";
import type { MutationOpComponentProps } from "~/ops";
import { BusinessCredentialModal } from "./business-credential-modal";
import { lookupPickerFieldAt, ProvinceScope } from "~/features/lookups";
import { CustomDomainNotice } from "./custom-domain-notice";
import { OwnerFields } from "~/features/user";
import { FEATURE_OPTIONS } from "~/features/subscription";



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

function isBusiness(value: unknown): value is IBusiness {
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
  store,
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
    domain: string | null;
  } | null>(null);

  const row = isBusiness(payload) ? payload : null;
  const isEdit = Boolean(row);
  const copy = isEdit ? EDIT_COPY : CREATE_COPY;

  /**
   * `user` and `company` arrive on the row, so the nested shape maps
   * straight onto the API body. The row is API-typed and the form is
   * schema-typed, so this takes one cast at the boundary — rather than a
   * per-field default map that would silently drift as the schemas change.
   */
  const defaultValues = {
    name: row?.name ?? "",
    domain: row?.domain ?? "",
    /**
     * Create only. `updateBusinessSchema` is strict and carries none of these,
     * so seeding them on an edit fails validation on keys the form never
     * shows — and the save then does nothing.
     */
    ...(isEdit
      ? null
      : {
          /**
           * The picker is the default: you look for the person first, and
           * create one from the top of that dropdown when they are not already
           * there.
           */
          user: { mode: "existing", userId: "" },
          company: withoutNulls(row?.company),
          features: { includeFeatures: [], excludeFeatures: [] },
        }),
  } as unknown as Partial<
    | z.output<typeof createBusinessSchema>
    | z.output<typeof updateBusinessSchema>
  >;

  if (!isOpen && !credentials) return null;

  const featureOptions = FEATURE_OPTIONS.map((opt) => ({
    label: t(opt.labelKey),
    value: opt.value,
  }));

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
              domain: {
                label: t("businesses.fields.domain"),
                // The platform's own business keeps its domain.
                disabled: Boolean(row?.isPlatform),
              },
              "user.firstName": {
                label: t("businesses.fields.ownerFirstName"),
              },
              "user.lastName": {
                label: t("businesses.fields.ownerLastName"),
              },
              "user.email": { label: t("businesses.fields.ownerEmail") },
              "user.gender": {
                label: t("businesses.fields.ownerGender"),
                options: genderOptions(t),
              },
              "user.dateOfBirth": {
                label: t("businesses.fields.ownerDateOfBirth"),
                maxDate: new Date(),
              },
              "company.companyName": {
                label: t("businesses.fields.companyName"),
              },
              "company.ntn": {
                label: t("businesses.fields.ntn"),
                placeholder: t("businesses.fields.ntnPlaceholder"),
              },
              "company.strn": {
                label: t("businesses.fields.strn"),
              },
              "company.companyAddress": {
                type: "textarea",
                label: t("businesses.fields.address"),
              },
              "company.companyPhoneNumber": {
                label: t("businesses.fields.phone"),
              },
              "company.companyEmail": {
                label: t("businesses.fields.companyEmail"),
              },
              ...lookupPickerFieldAt(
                store,
                "company.companyCountry",
                "pickCountry",
                { label: t("businesses.fields.country") },
              ),
              // A province is meaningless before a country, so it waits for one.
              ...lookupPickerFieldAt(store, "company.companyProvince", "pickProvince", {
                label: t("businesses.fields.province"),
                disabled: (values) => !(values.company as Record<string, unknown> | undefined)?.companyCountry,
              }),
              "company.bankNotes": {
                type: "textarea",
                label: t("businesses.fields.bankNotes"),
              },
              "company.isRegistered": {
                label: t("businesses.fields.isRegistered"),
              },
              "company.companyLogoId": { hidden: true },
              "features.includeFeatures": {
                label: t("businesses.fields.includeFeatures"),
                options: featureOptions,
              },
              "features.excludeFeatures": {
                label: t("businesses.fields.excludeFeatures"),
                options: featureOptions,
              },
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
              // Only a newly created owner has credentials; picking an existing
              // user keeps the password they already sign in with.
              if (result.credentials) {
                setCredentials({
                  email: result.credentials.email,
                  password: result.credentials.password,
                  businessName: values.name ?? "",
                  domain: values.domain ?? null,
                });
              }
            }}
          >
            {({ fields, form }) => (
              <>
                {fields.name}
                {fields.domain}
                {/* Only renders once a domain of its own is typed — a bare
                    label needs no DNS at all. */}
                <CustomDomainNotice
                  value={form.watch("domain") as string | undefined}
                />
                {/*
                  Create only. `updateBusinessSchema` carries neither `user` nor
                  `company`: the owner is edited through `PATCH /users/:id` and the
                  company through `PATCH /companies/:id`, each from its own form on
                  the detail page. Saving a business no longer rewrites three
                  tables at once.
                */}
                {isEdit ? null : (
                  <OwnerFields
                    form={form}
                    store={store}
                    newUserFields={
                      <>
                        {fields["user.firstName"]}
                        {fields["user.lastName"]}
                        <div className="sm:col-span-2">
                          {fields["user.email"]}
                        </div>
                        {fields["user.gender"]}
                        {fields["user.dateOfBirth"]}
                      </>
                    }
                  />
                )}

{isEdit ? null : (
                  <FormSection
                    title={t("businesses.create.companyInformation")}
                    form={form}
                    names={["company"]}
                    grid={false}
                    defaultOpen={!isEdit}
                  >
                    <div className="grid gap-3">
                      {/* Paired two-up: the name with its phone, then the two tax
                          numbers, then the address pickers. */}
                      <div className="grid gap-3 sm:grid-cols-2">
                        {fields["company.companyName"]}
                        {fields["company.companyPhoneNumber"]}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {fields["company.companyEmail"]}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {fields["company.ntn"]}
                        {fields["company.strn"]}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {fields["company.companyCountry"]}
                        {/* The field is generated like any other; this only keeps
                            the catalogue scoped to the country beside it. */}
                        <ProvinceScope form={form} store={store} prefix="company.">
                          {fields["company.companyProvince"]}
                        </ProvinceScope>
                      </div>
                      {fields["company.companyAddress"]}
                      {fields["company.bankNotes"]}
                      {fields["company.isRegistered"]}
                    </div>
                  </FormSection>
                )}

                {/* Create only, like the company: afterwards the overrides are
                    edited from the features section on the detail page. */}
                {isEdit ? null : (
                  <FormSection
                    title={t("businesses.create.features")}
                    form={form}
                    names={["features"]}
                    grid={false}
                    defaultOpen={false}
                  >
                    <div className="grid gap-3">
                      {fields["features.includeFeatures"]}
                      <p className="text-xs text-muted-foreground">
                        {t("businesses.fields.includeFeaturesHint")}
                      </p>
                      {fields["features.excludeFeatures"]}
                      <p className="text-xs text-muted-foreground">
                        {t("businesses.fields.excludeFeaturesHint")}
                      </p>
                    </div>
                  </FormSection>
                )}
              </>
            )}
          </SchemaForm>
        </Modal>
      ) : null}

      {credentials ? (
        <BusinessCredentialModal
          open
          email={credentials.email}
          password={credentials.password}
          businessName={credentials.businessName}
          domain={credentials.domain}
          onClose={() => setCredentials(null)}
        />
      ) : null}
    </>
  );
}
