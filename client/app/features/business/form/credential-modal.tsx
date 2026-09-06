import { useMemo, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { PUBLIC_ROUTES } from "~/config/routes.config";
import { withAppBasename } from "~/lib/app-base";
import { useI18n } from "~/hooks";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";

type CredentialModalProps = {
  open: boolean;
  email: string;
  password: string;
  businessName?: string;
  subdomain?: string | null;
  onClose: () => void;
};

export function CredentialModal({
  open,
  email,
  password,
  businessName,
  subdomain,
  onClose,
}: CredentialModalProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const loginPath = withAppBasename(PUBLIC_ROUTES.LOGIN);
  const loginUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${loginPath}`
      : loginPath;

  const credentialsText = useMemo(() => {
    const lines = [
      businessName ? `${t("businesses.credentials.business")}: ${businessName}` : null,
      subdomain ? `${t("businesses.credentials.subdomain")}: ${subdomain}` : null,
      `${t("businesses.credentials.email")}: ${email}`,
      `${t("businesses.credentials.password")}: ${password}`,
      `${t("businesses.credentials.loginUrl")}: ${loginUrl}`,
    ].filter(Boolean);
    return lines.join("\n");
  }, [t, businessName, subdomain, email, password, loginUrl]);

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(credentialsText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const shareWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(credentialsText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("businesses.credentials.title")}</DialogTitle>
          <DialogDescription>
            {t("businesses.credentials.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="relative space-y-4 rounded-lg border border-border/60 bg-muted/40 p-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 h-8 w-8"
            onClick={() => void copyAll()}
            aria-label={
              copied
                ? t("businesses.credentials.copied")
                : t("businesses.credentials.copy")
            }
          >
            {copied ? (
              <CheckIcon className="h-4 w-4" />
            ) : (
              <CopyIcon className="h-4 w-4" />
            )}
          </Button>

          {businessName ? (
            <Field label={t("businesses.credentials.business")} value={businessName} />
          ) : null}
          {subdomain ? (
            <Field label={t("businesses.credentials.subdomain")} value={subdomain} />
          ) : null}
          <Field label={t("businesses.credentials.email")} value={email} />
          <Field label={t("businesses.credentials.password")} value={password} />
          <Field label={t("businesses.credentials.loginUrl")} value={loginUrl} />
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.actions.close")}
          </Button>
          <Button type="button" onClick={shareWhatsApp}>
            {t("businesses.credentials.shareWhatsApp")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="mb-1 text-xs text-muted-foreground">{label}</p>
      <div className="rounded-md border bg-background px-2 py-1.5 font-mono text-sm">
        {value}
      </div>
    </div>
  );
}
