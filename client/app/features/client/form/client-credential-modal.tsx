import { useMemo } from "react";
import {
  CredentialModal,
  type CredentialEntry,
} from "~/components/credential-modal";
import { PUBLIC_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { withAppBasename } from "~/lib/app-base";

type ClientCredentialModalProps = {
  open: boolean;
  email: string;
  password: string;
  onClose: () => void;
};

/** Generated client portal login, shown once after a client is created. */
export function ClientCredentialModal({
  open,
  email,
  password,
  onClose,
}: ClientCredentialModalProps) {
  const { t } = useI18n();
  const loginPath = withAppBasename(PUBLIC_ROUTES.LOGIN);
  const loginUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${loginPath}`
      : loginPath;

  const entries = useMemo<CredentialEntry[]>(
    () => [
      { label: t("clients.fields.email"), value: email },
      {
        label: t("clients.credentials.password"),
        value: password,
        secret: true,
        mono: true,
      },
      { label: t("clients.credentials.loginUrl"), value: loginUrl, mono: true },
    ],
    [t, email, password, loginUrl],
  );

  return (
    <CredentialModal
      open={open}
      onClose={onClose}
      title={t("clients.credentials.title")}
      description={t("clients.credentials.description")}
      entries={entries}
    />
  );
}
