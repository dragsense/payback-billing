import { useState } from "react";
import { CheckIcon, CopyIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { cn } from "~/lib/utils";

export type CopyFieldProps = {
  label: string;
  value: string;
  /** Mask the value behind a reveal toggle. */
  secret?: boolean;
  /** Render the value in a monospace face (keys, ids, URLs). */
  mono?: boolean;
  /** Show the per-field copy button. */
  copyable?: boolean;
  className?: string;
};

/** Read-only labelled value with copy — and reveal, when it is a secret. */
export function CopyField({
  label,
  value,
  secret = false,
  mono = false,
  copyable = true,
  className,
}: CopyFieldProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(!secret);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — nothing to recover */
    }
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "min-w-0 flex-1 rounded-md border bg-background px-2 py-1.5 text-sm break-all",
            mono && "font-mono",
          )}
        >
          {revealed ? value : "•".repeat(Math.min(value.length, 24))}
        </div>
        {secret ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={label}
            onClick={() => setRevealed((prev) => !prev)}
          >
            {revealed ? (
              <EyeOffIcon className="size-4" />
            ) : (
              <EyeIcon className="size-4" />
            )}
          </Button>
        ) : null}
        {copyable ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={copied ? t("common.actions.copied") : t("common.actions.copy")}
            onClick={copy}
          >
            {copied ? (
              <CheckIcon className="size-4" />
            ) : (
              <CopyIcon className="size-4" />
            )}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
