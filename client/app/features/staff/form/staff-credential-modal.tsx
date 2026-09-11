import { useMemo } from "react";
import {
  CredentialModal,
  type CredentialEntry,
} from "~/components/credential-modal";
import { PUBLIC_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { withAppBasename } from "~/lib/app-base";

type StaffCredentialModalProps = {
  open: boolean;
  email: string;
  password: string;
  onClose: () => void;
};

/** Generated staff login, shown once after a staff member is created. */
export function StaffCredentialModal({
  open,
  email,
  password,
  onClose,
}: StaffCredentialModalProps) {
  const { t } = useI18n();
  const loginPath = withAppBasename(PUBLIC_ROUTES.LOGIN);
  const loginUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${loginPath}`
      : loginPath;

  const entries = useMemo<CredentialEntry[]>(
    () => [
      { label: t("staff.fields.email"), value: email },
      {
        label: t("staff.credentials.password"),
        value: password,
        secret: true,
        mono: true,
      },
      { label: t("staff.credentials.loginUrl"), value: loginUrl, mono: true },
    ],
    [t, email, password, loginUrl],
  );

  return (
    <CredentialModal
      open={open}
      onClose={onClose}
      title={t("staff.credentials.title")}
      description={t("staff.credentials.description")}
      entries={entries}
    />
  );
}
