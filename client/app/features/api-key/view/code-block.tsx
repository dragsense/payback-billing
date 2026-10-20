import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "~/components/ui";
import { useI18n } from "~/hooks";

/** A monospace sample with a copy button. */
export function CodeBlock({ code }: { code: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked — the text is still selectable.
    }
  };

  return (
    <div className="relative" dir="ltr">
      <pre className="bg-muted overflow-x-auto rounded-md p-3 pr-20 font-mono text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="absolute top-1.5 right-1.5"
        onClick={copy}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? t("apiDocs.copied") : t("apiDocs.copy")}
      </Button>
    </div>
  );
}
