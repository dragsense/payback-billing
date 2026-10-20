import { useState } from "react";
import {
  EClientType,
  createClientSchema,
  type TCreateClientData,
  type TCreateClientResponse,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { FormSection } from "~/components/form-ui/form-section";
import { useI18n } from "~/hooks";
import { genderOptions } from "~/features/user/form/gender-options";
import { lookupPickerFieldAt, ProvinceScope } from "~/features/lookups";
import { OwnerFields } from "~/features/user";
import type { MutationOpComponentProps } from "~/ops";
import { ClientCredentialModal } from "./client-credential-modal";

/**
 * New client: the person who signs in, plus the one company they invoice under.
 *
 * Both halves mirror business create — the same owner block (create a person or
 * reuse one) and the same collapsible company fieldset — because a client and a
 * business differ in what they are for, not in what has to be captured.
 */
export function CreateClientModal({
  store,
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
  } | null>(null);

  if (!isOpen && !credentials) return null;

  return (
    <>
      {isOpen ? (
        <Modal
          title={t("clients.create.title")}
          description={t("clients.create.description")}
          onClose={close}
          className={MODAL_LARGE_CLASS}
          error={
            isError
              ? error instanceof Error
                ? error.message
                : t("clients.create.failed")
              : null
          }
          footer={
            <>
              <Button type="button" variant="outline" onClick={close}>
                {t("common.actions.cancel")}
              </Button>
              <Button
                type="submit"
                form="create-client-form"
                disabled={isPending}
              >
                {isPending
                  ? t("clients.create.submitting")
                  : t("clients.create.submit")}
              </Button>
            </>
          }
        >
          <SchemaForm
            id="create-client-form"
            schema={createClientSchema}
            /** `user` and `company` are both nested one level down. */
            depth={1}
            defaultValues={{
              // Start on the picker; "Create a new person" sits at the top of it.
              user: { mode: "existing", userId: "" },
              clientType: EClientType.B2B,
              // A new client can sign in; cancelling their own plan is opt-in.
              portalAccess: true,
              canCancelSubscription: false,
            }}
            fieldConfig={{
              "user.firstName": { label: t("clients.fields.firstName") },
              "user.lastName": { label: t("clients.fields.lastName") },
              "user.email": { label: t("clients.fields.email") },
              "user.gender": {
                label: t("clients.fields.gender"),
                options: genderOptions(t),
              },
              "user.dateOfBirth": {
                label: t("clients.fields.dateOfBirth"),
                maxDate: new Date(),
              },
              "company.companyName": { label: t("clients.fields.companyName") },
              "company.ntn": { label: t("clients.fields.ntn") },
              "company.strn": { label: t("clients.fields.strn") },
              "company.companyAddress": {
                type: "textarea",
                label: t("clients.fields.address"),
              },
              "company.companyPhoneNumber": {
                label: t("clients.fields.phone"),
              },
              "company.companyEmail": {
                label: t("clients.fields.companyEmail"),
              },
              "company.bankNotes": {
                type: "textarea",
                label: t("clients.fields.bankNotes"),
              },
              "company.isRegistered": {
                label: t("clients.fields.isRegistered"),
              },
              "company.companyLogoId": { hidden: true },
              clientType: {
                label: t("clients.fields.clientType"),
                options: Object.values(EClientType).map((value) => ({
                  value,
                  label: t(`clients.types.${value}`),
                })),
              },
              portalAccess: { label: t("clients.fields.portalAccess") },
              // Only offered with portal access — without it there is no portal
              // to cancel from.
              canCancelSubscription: {
                label: t("clients.fields.canCancelSubscription"),
                hidden: (values) => values.portalAccess !== true,
              },
              ...lookupPickerFieldAt(
                store,
                "company.companyCountry",
                "pickCountry",
                { label: t("clients.fields.country") },
              ),
              // A province is meaningless before a country, so it waits for one.
              ...lookupPickerFieldAt(store, "company.companyProvince", "pickProvince", {
                label: t("clients.fields.province"),
                disabled: (values) => !(values.company as Record<string, unknown> | undefined)?.companyCountry,
              }),
            }}
            className="grid gap-4"
            onSubmit={async (values) => {
              const result = (await submit({
                ...values,
                // Hidden while access is off, so whatever it last held is dropped.
                canCancelSubscription:
                  values.portalAccess === true &&
                  values.canCancelSubscription === true,
              } as TCreateClientData)) as TCreateClientResponse;
              close();
              /**
               * Only a newly created person has a password to hand over; picking
               * an existing one leaves their sign-in untouched, so the server
               * returns no credentials and there is nothing to show.
               */
              if (result?.credentials) {
                setCredentials({
                  email: result.credentials.email,
                  password: result.credentials.password,
                });
              }
            }}
          >
            {({ fields, form }) => (
              <>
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

                <FormSection
                  title={t("clients.company.heading")}
                  form={form}
                  names={["company"]}
                  grid={false}
                  defaultOpen
                >
                  <div className="grid gap-3">
                    {/* Same pairing as business create, so the two read alike. */}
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

                <FormSection
                  title={t("clients.portal.heading")}
                  form={form}
                  names={["clientType", "portalAccess", "canCancelSubscription"]}
                  grid={false}
                  defaultOpen
                >
                  <div className="grid gap-3">
                    {fields.clientType}
                    {fields.portalAccess}
                    {fields.canCancelSubscription}
                  </div>
                </FormSection>
              </>
            )}
          </SchemaForm>
        </Modal>
      ) : null}

      {credentials ? (
        <ClientCredentialModal
          open
          email={credentials.email}
          password={credentials.password}
          onClose={() => setCredentials(null)}
        />
      ) : null}
    </>
  );
}
