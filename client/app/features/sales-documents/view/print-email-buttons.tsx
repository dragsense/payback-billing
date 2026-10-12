import { Mail, Printer } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useI18n } from "~/hooks";
import { API_BASE_URL } from "~/lib/api";
import { useMaybeOp, type OpsStore } from "~/ops";

/**
 * Print and email for one document. Print opens the server's printable page in
 * a new tab; email sends that same page to the party named on the document.
 * The email button only shows where the pack carries the op and it is allowed.
 */
export function PrintEmailButtons({
  store,
  apiPath,
  id,
  emailOp,
}: {
  store: OpsStore;
  /** The document's API path, e.g. `/client-receipts`. */
  apiPath: string;
  id: string;
  emailOp: string;
}) {
  const { t } = useI18n();
  const email = useMaybeOp(store, emailOp);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          window.open(
            `${API_BASE_URL}${apiPath}/${id}/print`,
            "_blank",
            "noreferrer",
          )
        }
      >
        <Printer className="size-4" />
        {t("salesDocuments.print")}
      </Button>
      {email?.kind === "mutation" && email.allowed ? (
        <Button
          type="button"
          variant="outline"
          disabled={email.isPending}
          onClick={() => void email.run({ id }).catch(() => {})}
        >
          <Mail className="size-4" />
          {t("salesDocuments.sendEmail")}
        </Button>
      ) : null}
    </>
  );
}
