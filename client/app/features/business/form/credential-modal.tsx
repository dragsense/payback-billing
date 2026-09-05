import { useMemo, useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { PUBLIC_ROUTES } from "~/config/routes.config";
import { withAppBasename } from "~/lib/app-base";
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
  const [copied, setCopied] = useState(false);
  const loginPath = withAppBasename(PUBLIC_ROUTES.LOGIN);
  const loginUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${loginPath}`
      : loginPath;

  const credentialsText = useMemo(() => {
    const lines = [
      businessName ? `Business: ${businessName}` : null,
      subdomain ? `Subdomain: ${subdomain}` : null,
      `Email: ${email}`,
      `Password: ${password}`,
      `Login URL: ${loginUrl}`,
    ].filter(Boolean);
    return lines.join("\n");
  }, [businessName, subdomain, email, password, loginUrl]);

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
          <DialogTitle>Business account created</DialogTitle>
          <DialogDescription>
            Credentials were emailed to the owner. Copy or share them securely.
          </DialogDescription>
        </DialogHeader>

        <div className="relative space-y-4 rounded-lg border border-border/60 bg-muted/40 p-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 h-8 w-8"
            onClick={() => void copyAll()}
            aria-label="Copy credentials"
          >
            {copied ? (
              <CheckIcon className="h-4 w-4" />
            ) : (
              <CopyIcon className="h-4 w-4" />
            )}
          </Button>

          {businessName ? (
            <Field label="Business" value={businessName} />
          ) : null}
          {subdomain ? <Field label="Subdomain" value={subdomain} /> : null}
          <Field label="Email" value={email} />
          <Field label="Password" value={password} />
          <Field label="Login URL" value={loginUrl} />
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button type="button" onClick={shareWhatsApp}>
            Share via WhatsApp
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
