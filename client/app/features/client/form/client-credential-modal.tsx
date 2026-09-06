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

type ClientCredentialModalProps = {
  open: boolean;
  email: string;
  password: string;
  onClose: () => void;
};

export function ClientCredentialModal({
  open,
  email,
  password,
  onClose,
}: ClientCredentialModalProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const loginPath = withAppBasename(PUBLIC_ROUTES.LOGIN);
  const loginUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${loginPath}`
      : loginPath;

  const credentialsText = useMemo(() => {
    return [
      `${t("clients.fields.email")}: ${email}`,
      `${t("clients.credentials.password")}: ${password}`,
      `${t("clients.credentials.loginUrl")}: ${loginUrl}`,
    ].join("\n");
  }, [t, email, password, loginUrl]);

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(credentialsText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("clients.credentials.title")}</DialogTitle>
          <DialogDescription>
            {t("clients.credentials.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="relative space-y-4 rounded-lg border border-border/60 bg-muted/40 p-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 h-8 w-8"
            onClick={() => void copyAll()}
            aria-label={t("common.actions.copy")}
          >
            {copied ? (
              <CheckIcon className="h-4 w-4" />
            ) : (
              <CopyIcon className="h-4 w-4" />
            )}
          </Button>

          <Field label={t("clients.fields.email")} value={email} />
          <Field label={t("clients.credentials.password")} value={password} />
          <Field label={t("clients.credentials.loginUrl")} value={loginUrl} />
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.actions.close")}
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
