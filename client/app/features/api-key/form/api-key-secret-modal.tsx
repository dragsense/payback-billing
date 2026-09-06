import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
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

type ApiKeySecretModalProps = {
  open: boolean;
  name: string;
  apiKey: string;
  onClose: () => void;
};

export function ApiKeySecretModal({
  open,
  name,
  apiKey,
  onClose,
}: ApiKeySecretModalProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(apiKey);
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
          <DialogTitle>{t("apiKeys.secret.title")}</DialogTitle>
          <DialogDescription>{t("apiKeys.secret.description")}</DialogDescription>
        </DialogHeader>

        <div className="relative space-y-4 rounded-lg border border-border/60 bg-muted/40 p-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 h-8 w-8"
            onClick={() => void copy()}
            aria-label={t("common.actions.copy")}
          >
            {copied ? (
              <CheckIcon className="h-4 w-4" />
            ) : (
              <CopyIcon className="h-4 w-4" />
            )}
          </Button>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">
              {t("apiKeys.fields.name")}
            </p>
            <div className="rounded-md border bg-background px-2 py-1.5 text-sm">
              {name}
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">
              {t("apiKeys.secret.key")}
            </p>
            <div className="rounded-md border bg-background px-2 py-1.5 font-mono text-sm break-all">
              {apiKey}
            </div>
          </div>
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
