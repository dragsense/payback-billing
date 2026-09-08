import { useState } from "react";
import {
  createClientFormSchema,
  type EIntegrationType,
  type TCreateClientData,
  type TCreateClientResponse,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import { ClientCredentialModal } from "./client-credential-modal";
import { CompanyProfileTabs, useCompanyProfiles } from "./company-profile-tabs";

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

  // Which company profile tabs to offer — the business's enabled integrations.
  const options = useOp(store, "listClientCompanyProfileOptions");
  const integrationTypes =
    options.kind === "query" && Array.isArray(options.data)
      ? (options.data as EIntegrationType[])
      : [];
  const profiles = useCompanyProfiles(integrationTypes);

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
            schema={createClientFormSchema}
            fieldConfig={{
              firstName: { label: t("clients.fields.firstName") },
              lastName: { label: t("clients.fields.lastName") },
              email: { label: t("clients.fields.email") },
            }}
            className="grid gap-4"
            onSubmit={async (values) => {
              const body: TCreateClientData = {
                user: values,
                companyProfiles: profiles.toPayload(),
              };
              const result = (await submit(body)) as TCreateClientResponse;
              close();
              setCredentials({
                email: result.credentials.email,
                password: result.credentials.password,
              });
            }}
          >
            {({ fields }) => (
              <>
                <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                  {fields.firstName}
                  {fields.lastName}
                </div>
                {fields.email}

                <div className="space-y-2 border-t border-border/70 pt-4">
                  <h3 className="text-sm font-semibold">
                    {t("clients.company.heading")}
                  </h3>
                  <CompanyProfileTabs
                    integrationTypes={integrationTypes}
                    state={profiles}
                  />
                </div>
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
