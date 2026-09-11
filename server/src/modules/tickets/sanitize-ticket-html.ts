import sanitizeHtml from "sanitize-html";

/**
 * Whitelist for ticket descriptions — exactly what the Tiptap editor emits,
 * nothing more. Scripts, styles, event handlers and `javascript:` URLs are
 * stripped so the stored HTML is safe to render.
 */
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "hr",
    "h1", "h2", "h3",
    "strong", "b", "em", "i", "u", "s", "code",
    "blockquote", "pre",
    "ul", "ol", "li",
    "a", "img",
  ],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt", "title"],
    ol: ["start"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["http", "https"] },
  allowProtocolRelative: false,
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", {
      target: "_blank",
      rel: "noopener noreferrer nofollow",
    }),
  },
};

/** Empty editor output (`<p></p>`) collapses to null. */
export function sanitizeTicketHtml(html: string | null | undefined): string | null {
  if (html == null) return null;
  const clean = sanitizeHtml(html, OPTIONS).trim();
  const hasContent =
    clean.includes("<img") || clean.replace(/<[^>]*>/g, "").trim().length > 0;
  return hasContent ? clean : null;
}
