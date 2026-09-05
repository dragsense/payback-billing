import { useState } from "react";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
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
      title="Edit company"
      description="Company information for invoices (tokens live under Integrate)."
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : "Update failed"
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="edit-company-form" disabled={isPending}>
            {isPending ? "Saving…" : "Save"}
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
          <Label htmlFor="co-name">Company name</Label>
          <Input
            id="co-name"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          <div className="grid gap-2">
            <Label htmlFor="co-ntn">NTN / CNIC</Label>
            <Input
              id="co-ntn"
              value={ntn}
              onChange={(e) => setNtn(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="co-addr">Address</Label>
          <Input
            id="co-addr"
            value={companyAddress}
            onChange={(e) => setCompanyAddress(e.target.value)}
          />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          <div className="grid gap-2">
            <Label htmlFor="co-phone">Phone</Label>
            <Input
              id="co-phone"
              value={companyPhoneNumber}
              onChange={(e) => setCompanyPhoneNumber(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="co-prov">Province</Label>
            <Input
              id="co-prov"
              value={companyProvince}
              onChange={(e) => setCompanyProvince(e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="co-country">Country</Label>
          <Input
            id="co-country"
            value={companyCountry}
            onChange={(e) => setCompanyCountry(e.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="co-bank">Bank notes</Label>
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
          Registered sales tax payer
        </label>
      </form>
    </Modal>
  );
}
