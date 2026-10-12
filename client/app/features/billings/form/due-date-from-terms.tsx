import { useEffect } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useApiQueryKeyed } from "~/hooks";
import { billingsService } from "../api";

/**
 * Sets a new invoice's due date from the client's payment terms: the issue
 * date plus the days they are given. Only where the business uses credit
 * control and the client has terms — and never over a due date typed by hand.
 * Renders nothing.
 */
export function DueDateFromTerms({
  form,
  enabled,
}: {
  // The billing form's own values; only these three fields are touched.
  form: UseFormReturn<any>;
  enabled: boolean;
}) {
  const companyId = String(form.watch("companyId") ?? "");
  const issueDate = form.watch("issueDate") as Date | string | undefined;
  const issued = issueDate ? new Date(issueDate).getTime() : null;

  const terms = useApiQueryKeyed(
    ["billings", "payment-terms", companyId],
    () => billingsService.paymentTerms(companyId),
    { enabled: enabled && Boolean(companyId), staleTime: 60_000, retry: false },
  );
  const days = terms.data?.paymentTermsDays ?? 0;

  useEffect(() => {
    if (!enabled || !(days > 0)) return;
    if (form.formState.dirtyFields.dueDate) return;
    const due = issued ? new Date(issued) : new Date();
    due.setDate(due.getDate() + days);
    form.setValue("dueDate", due, { shouldValidate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, days, companyId, issued]);

  return null;
}
