/**
 * After a submit that failed validation, bring the first invalid field into
 * view — long forms scroll inside their modal, so an error out of sight reads
 * as a button that does nothing.
 *
 * A field inside a folded `FormSection` (`<details>`) is opened first. Runs a
 * frame later, once the error state has rendered `aria-invalid`.
 */
export function revealFirstError(form: HTMLElement | null | undefined) {
  if (!form || typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
    const field = form.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!field) return;
    for (
      let details = field.closest("details");
      details;
      details = details.parentElement?.closest("details") ?? null
    ) {
      details.open = true;
    }
    field.scrollIntoView({ behavior: "smooth", block: "center" });
    field.focus({ preventScroll: true });
  });
}
