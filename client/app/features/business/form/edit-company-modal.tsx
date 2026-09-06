import { useState } from "react";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";

type CompanyPayload = {
  id: string;
  companyInformation?: {
    companyName?: string | null;
    ntn?: string | null;
    companyAddress?: string | null;
    companyPhoneNumber?: string | null;
    companyProvince?: string | null;
    companyCountry?: string | null;
    isRegistered?: boolean;
    bankNotes?: string | null;
  } | null;
};

export function EditCompanyModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = (payload ?? {}) as CompanyPayload;
  const c = row.companyInformation ?? {};
  const [companyName, setCompanyName] = useState(c.companyName ?? "");
  const [ntn, setNtn] = useState(c.ntn ?? "");
  const [companyAddress, setCompanyAddress] = useState(c.companyAddress ?? "");
  const [companyPhoneNumber, setCompanyPhoneNumber] = useState(
    c.companyPhoneNumber ?? "",
  );
  const [companyProvince, setCompanyProvince] = useState(
    c.companyProvince ?? "",
  );
  const [companyCountry, setCompanyCountry] = useState(c.companyCountry ?? "");
  const [isRegistered, setIsRegistered] = useState(Boolean(c.isRegistered));
  const [bankNotes, setBankNotes] = useState(c.bankNotes ?? "");

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title={t("businesses.editCompany.title")}
      description={t("businesses.editCompany.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.editCompany.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="edit-company-form" disabled={isPending}>
            {isPending
              ? t("businesses.editCompany.submitting")
              : t("businesses.editCompany.submit")}
          </Button>
        </>
      }
    >
      <form
        id="edit-company-form"
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit({
            id: row.id,
            companyInformation: {
              companyName: companyName.trim() || undefined,
              ntn: ntn.trim() || null,
              companyAddress: companyAddress.trim() || null,
              companyPhoneNumber: companyPhoneNumber.trim() || null,
              companyProvince: companyProvince.trim() || null,
              companyCountry: companyCountry.trim() || null,
              isRegistered,
              bankNotes: bankNotes.trim() || null,
            },
          }).then(() => close());
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="co-name">{t("businesses.fields.companyName")}</Label>
          <Input
            id="co-name"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          <div className="grid gap-2">
            <Label htmlFor="co-ntn">{t("businesses.fields.ntnOrCnic")}</Label>
            <Input
              id="co-ntn"
              value={ntn}
              onChange={(e) => setNtn(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="co-addr">{t("businesses.fields.address")}</Label>
          <Input
            id="co-addr"
            value={companyAddress}
            onChange={(e) => setCompanyAddress(e.target.value)}
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          <div className="grid gap-2">
            <Label htmlFor="co-phone">{t("businesses.fields.phone")}</Label>
            <Input
              id="co-phone"
              value={companyPhoneNumber}
              onChange={(e) => setCompanyPhoneNumber(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="co-prov">{t("businesses.fields.province")}</Label>
            <Input
              id="co-prov"
              value={companyProvince}
              onChange={(e) => setCompanyProvince(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="co-country">{t("businesses.fields.country")}</Label>
          <Input
            id="co-country"
            value={companyCountry}
            onChange={(e) => setCompanyCountry(e.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="co-bank">{t("businesses.fields.bankNotes")}</Label>
          <Input
            id="co-bank"
            value={bankNotes}
            onChange={(e) => setBankNotes(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isRegistered}
            onChange={(e) => setIsRegistered(e.target.checked)}
          />
          {t("businesses.fields.isRegistered")}
        </label>
      </form>
    </Modal>
  );
}
