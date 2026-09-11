import { useMemo } from "react";
import {
  CredentialModal,
  type CredentialEntry,
} from "~/components/credential-modal";
import { useI18n } from "~/hooks";

type ApiKeySecretModalProps = {
  open: boolean;
  name: string;
  apiKey: string;
  onClose: () => void;
};

/** The generated API key, shown once at creation and never again. */
export function ApiKeySecretModal({
  open,
  name,
  apiKey,
  onClose,
}: ApiKeySecretModalProps) {
  const { t } = useI18n();

  const entries = useMemo<CredentialEntry[]>(
    () => [
      { label: t("apiKeys.fields.name"), value: name },
      {
        label: t("apiKeys.secret.key"),
        value: apiKey,
        secret: true,
        mono: true,
      },
    ],
    [t, name, apiKey],
  );

  return (
    <CredentialModal
      open={open}
      onClose={onClose}
      title={t("apiKeys.secret.title")}
      description={t("apiKeys.secret.description")}
      entries={entries}
    />
  );
}
