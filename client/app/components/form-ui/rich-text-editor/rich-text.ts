/** True when the string already carries markup (vs. legacy plain text). */
export function isRichHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Normalizes stored content to HTML. Records saved before the rich editor are
 * plain text — their line breaks become paragraphs so nothing collapses.
 */
export function toRichHtml(value: string | null | undefined): string {
  if (!value) return "";
  if (isRichHtml(value)) return value;
  return value
    .split(/\r?\n/)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}
