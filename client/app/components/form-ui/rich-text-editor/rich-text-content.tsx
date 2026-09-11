import { useMemo } from "react";
import DOMPurify from "dompurify";
import { cn } from "~/lib/utils";
import { toRichHtml } from "./rich-text";

/**
 * Read-only view of `RichTextEditor` output. The server already sanitizes on
 * write; DOMPurify here is defence in depth (DOM-only, so SSR renders empty).
 */
export function RichTextContent({
  html,
  className,
}: {
  html: string | null | undefined;
  className?: string;
}) {
  const safe = useMemo(() => {
    if (typeof window === "undefined") return "";
    return DOMPurify.sanitize(toRichHtml(html), {
      FORBID_TAGS: ["style", "form", "input"],
      FORBID_ATTR: ["style"],
    });
  }, [html]);

  return (
    <div
      className={cn("rich-content text-sm", className)}
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  );
}
