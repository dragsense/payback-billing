import { useState } from "react";
import {
  createApiKeySchema,
  type ICreateApiKeyResponse,
  type TCreateApiKeyData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { ApiKeySecretModal } from "./api-key-secret-modal";

export function CreateApiKeyModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  // Opened from a user's page with `{ userId }` — whose key this will be.
  const userId = (payload as { userId?: string } | null)?.userId;
  const [secret, setSecret] = useState<{ key: string; name: string } | null>(
    null,
  );

  if (!isOpen && !secret) return null;

  return (
    <>
      {isOpen ? (
        <Modal
          open={isOpen}
          title={t("apiKeys.create.title")}
          description={t("apiKeys.create.description")}
          onClose={close}
          className={MODAL_LARGE_CLASS}
          error={
            isError
              ? error instanceof Error
                ? error.message
                : t("apiKeys.create.failed")
              : null
          }
          footer={
            <>
              <Button type="button" variant="outline" onClick={close}>
                {t("common.actions.cancel")}
              </Button>
              <Button
                type="submit"
                form="create-api-key-form"
                disabled={isPending}
              >
                {isPending
                  ? t("apiKeys.create.submitting")
                  : t("apiKeys.create.submit")}
              </Button>
            </>
          }
        >
          <SchemaForm
            id="create-api-key-form"
            schema={createApiKeySchema}
            defaultValues={{ name: "" }}
            fieldConfig={{
              name: { label: t("apiKeys.fields.name") },
              expiresInDays: {
                label: t("apiKeys.fields.expiresInDays"),
                placeholder: t("apiKeys.fields.neverExpires"),
              },
              scopes: { hidden: true },
              userId: { hidden: true },
            }}
            className="grid gap-4"
            onSubmit={async (values) => {
              const body = { ...values, userId } as TCreateApiKeyData;
              const result = (await submit(body)) as ICreateApiKeyResponse;
              close();
              setSecret({ key: result.key, name: result.apiKey.name });
            }}
          >
            {({ fields }) => (
              <>
                {fields.name}
                {fields.expiresInDays}
              </>
            )}
          </SchemaForm>
        </Modal>
      ) : null}

      {secret ? (
        <ApiKeySecretModal
          open
          name={secret.name}
          apiKey={secret.key}
          onClose={() => setSecret(null)}
        />
      ) : null}
    </>
  );
}
