import {
  type EIntegrationType,
  type ICompanyInformation,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { useI18n } from "~/hooks";
import { useOp, type MutationOpComponentProps } from "~/ops";
import { CompanyProfileTabs, useCompanyProfiles } from "./company-profile-tabs";

type EditClientPayload = {
  id: string;
  userId?: string | null;
};

/**
 * Company profiles for an existing client — the default plus one tab per
 * integration the business has enabled. User details are edited elsewhere;
 * this modal submits only `companyProfiles`.
 */
export function EditClientCompanyModal({
  store,
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as EditClientPayload;

  const options = useOp(store, "listClientCompanyProfileOptions");
  const integrationTypes =
    options.kind === "query" && Array.isArray(options.data)
      ? (options.data as EIntegrationType[])
      : [];

  const existingOp = useOp(store, "getCompanyProfilesForUser");
  const existing =
    existingOp.kind === "query" && Array.isArray(existingOp.data)
      ? (existingOp.data as ICompanyInformation[])
      : [];

  const profiles = useCompanyProfiles(integrationTypes, existing);

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("clients.company.editTitle")}
      description={t("clients.company.editDescription")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clients.company.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button
            type="button"
            disabled={isPending}
            onClick={() =>
              void submit({
                id: row.id,
                companyProfiles: profiles.toPayload(),
              }).then(close)
            }
          >
            {isPending
              ? t("clients.company.submitting")
              : t("clients.company.submit")}
          </Button>
        </>
      }
    >
      <CompanyProfileTabs
        integrationTypes={integrationTypes}
        state={profiles}
      />
    </Modal>
  );
}
