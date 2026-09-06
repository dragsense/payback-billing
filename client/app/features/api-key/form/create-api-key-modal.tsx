import { useState } from "react";
import type {
  ICreateApiKeyResponse,
  TCreateApiKeyForUserData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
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
  const [name, setName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState("");
  const [secret, setSecret] = useState<{ key: string; name: string } | null>(
    null,
  );

  if (!isOpen && !secret) return null;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const body: TCreateApiKeyForUserData = {
      userId: row.userId,
      name: name.trim(),
      expiresInDays: expiresInDays ? Number(expiresInDays) : undefined,
    };
    const result = (await submit(body)) as ICreateApiKeyResponse;
    close();
    setSecret({ key: result.key, name: result.apiKey.name });
    setName("");
    setExpiresInDays("");
  };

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
          <form
            id="create-api-key-form"
            className="grid gap-4"
            onSubmit={(e) => void onSubmit(e)}
          >
            <div className="grid gap-2">
              <Label htmlFor="apikey-name">{t("apiKeys.fields.name")}</Label>
              <Input
                id="apikey-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="apikey-expires">
                {t("apiKeys.fields.expiresInDays")}
              </Label>
              <Input
                id="apikey-expires"
                type="number"
                min={1}
                max={3650}
                placeholder={t("apiKeys.fields.neverExpires")}
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
              />
            </div>
          </form>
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
