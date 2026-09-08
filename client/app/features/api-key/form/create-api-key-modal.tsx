import { useState } from "react";
import {
  createApiKeyForUserSchema,
  type ICreateApiKeyResponse,
  type TCreateApiKeyForUserData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { ApiKeySecretModal } from "./api-key-secret-modal";

type CreateApiKeyPayload = {
  userId: string;
};

export function CreateApiKeyModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as CreateApiKeyPayload;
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
                disabled={isPending || !row.userId}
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
            schema={createApiKeyForUserSchema}
            defaultValues={{ userId: row.userId, name: "" }}
            fieldConfig={{
              name: { label: t("apiKeys.fields.name") },
              expiresInDays: {
                label: t("apiKeys.fields.expiresInDays"),
                placeholder: t("apiKeys.fields.neverExpires"),
              },
              scopes: { hidden: true },
            }}
            className="grid gap-4"
            onSubmit={async (values) => {
              const body = values as TCreateApiKeyForUserData;
              const result = (await submit(body)) as ICreateApiKeyResponse;
              close();
              setSecret({ key: result.key, name: result.apiKey.name });
            }}
          >
            {({ fields }) => (
              <>
                {fields.userId}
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
