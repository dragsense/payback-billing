import { useMemo } from "react";
import {
  CredentialModal as SharedCredentialModal,
  type CredentialEntry,
} from "~/components/credential-modal";
import { Button } from "~/components/ui/button";
import { PUBLIC_ROUTES } from "~/config/routes.config";
import { useI18n } from "~/hooks";
import { withAppBasename } from "~/lib/app-base";

type BusinessCredentialModalProps = {
  open: boolean;
  email: string;
  password: string;
  businessName?: string;
  domain?: string | null;
  onClose: () => void;
};

/** Generated business-owner login, shown once after a business is created. */
export function BusinessCredentialModal({
  open,
  email,
  password,
  businessName,
  domain,
  onClose,
}: BusinessCredentialModalProps) {
  const { t } = useI18n();
  const loginPath = withAppBasename(PUBLIC_ROUTES.LOGIN);
  const loginUrl = `${window.location.origin}${loginPath}`;

  const entries = useMemo<CredentialEntry[]>(() => {
    const list: CredentialEntry[] = [];
    if (businessName) {
      list.push({
        label: t("businesses.credentials.business"),
        value: businessName,
      });
    }
    if (domain) {
      list.push({
        label: t("businesses.credentials.domain"),
        value: domain,
      });
    }
    list.push({ label: t("businesses.credentials.email"), value: email });
    list.push({
      label: t("businesses.credentials.password"),
      value: password,
      secret: true,
      mono: true,
    });
    list.push({
      label: t("businesses.credentials.loginUrl"),
      value: loginUrl,
      mono: true,
    });
    return list;
  }, [t, businessName, domain, email, password, loginUrl]);

  const shareWhatsApp = () => {
    const text = entries
      .map((entry) => `${entry.label}: ${entry.value}`)
      .join("\n");
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <SharedCredentialModal
      open={open}
      onClose={onClose}
      title={t("businesses.credentials.title")}
      description={t("businesses.credentials.description")}
      entries={entries}
      actions={
        <Button type="button" onClick={shareWhatsApp}>
          {t("businesses.credentials.shareWhatsApp")}
        </Button>
      }
    />
  );
}
