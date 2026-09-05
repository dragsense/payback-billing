import { useState } from "react";
import {
  type ESubscriptionFeatures,
  type TCreateBusinessResponse,
  type TCreateBusinessWithUserData,
  type TCreateCompanyInformationData,
} from "@payback-billing/contracts";
import { FEATURE_OPTIONS, toggleInList } from "~/features/subscription/form/options";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import type { MutationOpComponentProps } from "~/ops";
import { CredentialModal } from "./credential-modal";

export function CreateBusinessModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const [name, setName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [includeFeatures, setIncludeFeatures] = useState<
    ESubscriptionFeatures[]
  >([]);
  const [excludeFeatures, setExcludeFeatures] = useState<
    ESubscriptionFeatures[]
  >([]);
  const [companyName, setCompanyName] = useState("");
  const [ntn, setNtn] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyPhoneNumber, setCompanyPhoneNumber] = useState("");
  const [companyProvince, setCompanyProvince] = useState("");
  const [companyCountry, setCompanyCountry] = useState("");
  const [isRegistered, setIsRegistered] = useState(false);
  const [bankNotes, setBankNotes] = useState("");
  const [credentials, setCredentials] = useState<{
    email: string;
    password: string;
    businessName: string;
    subdomain: string | null;
  } | null>(null);

  const resetForm = () => {
    setName("");
    setSubdomain("");
    setEmail("");
    setFirstName("");
    setLastName("");
    setIncludeFeatures([]);
    setExcludeFeatures([]);
    setCompanyName("");
    setNtn("");
    setCompanyAddress("");
    setCompanyPhoneNumber("");
    setCompanyProvince("");
    setCompanyCountry("");
    setIsRegistered(false);
    setBankNotes("");
  };

  if (!isOpen && !credentials) return null;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const companyInformation: TCreateCompanyInformationData | undefined =
      companyName.trim() || ntn.trim() || companyAddress.trim()
        ? {
            companyName: companyName.trim() || undefined,
            ntn: ntn.trim() || undefined,
            companyAddress: companyAddress.trim() || null,
            companyPhoneNumber: companyPhoneNumber.trim() || null,
            companyProvince: companyProvince.trim() || null,
            companyCountry: companyCountry.trim() || null,
            isRegistered,
            bankNotes: bankNotes.trim() || null,
          }
        : undefined;

    const body: TCreateBusinessWithUserData = {
      name: name.trim(),
      subdomain: subdomain.trim().toLowerCase(),
      includeFeatures,
      excludeFeatures,
      user: {
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      },
      companyInformation,
    };

    const result = (await submit(body)) as TCreateBusinessResponse;
    close();
    setCredentials({
      email: result.credentials.email,
      password: result.credentials.password,
      businessName: name.trim(),
      subdomain: subdomain.trim().toLowerCase(),
    });
    resetForm();
  };

  return (
    <>
      {isOpen ? (
        <Modal
          title="New business"
          description="Creates owner account (password generated server-side), business, and optional company information."
          onClose={close}
          className={MODAL_LARGE_CLASS}
          error={
            isError
              ? error instanceof Error
                ? error.message
                : "Create failed"
              : null
          }
          footer={
            <>
              <Button type="button" variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                form="create-business-form"
                disabled={isPending}
              >
                {isPending ? "Creating…" : "Create business"}
              </Button>
            </>
          }
        >
            <form
              id="create-business-form"
              className="grid gap-4"
              onSubmit={(e) => void onSubmit(e)}
            >
              <div className="grid gap-2">
                <Label htmlFor="biz-name">Business name</Label>
                <Input
                  id="biz-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="biz-subdomain">Subdomain</Label>
                <Input
                  id="biz-subdomain"
                  value={subdomain}
                  onChange={(e) => setSubdomain(e.target.value.toLowerCase())}
                  required
                  pattern="^[a-z0-9]([a-z0-9-]*[a-z0-9])?$"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="biz-first">Owner first name</Label>
                  <Input
                    id="biz-first"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="biz-last">Owner last name</Label>
                  <Input
                    id="biz-last"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="biz-email">Owner email</Label>
                <Input
                  id="biz-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <fieldset className="grid gap-3 rounded-lg border border-border/60 p-3">
                <legend className="px-1 text-sm font-medium">
                  Company information
                </legend>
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
                    <Label htmlFor="co-ntn">NTN</Label>
                    <Input
                      id="co-ntn"
                      value={ntn}
                      onChange={(e) => setNtn(e.target.value.toUpperCase())}
                      placeholder="7 chars or 13-digit CNIC"
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="co-address">Address</Label>
                  <Input
                    id="co-address"
                    value={companyAddress}
                    onChange={(e) => setCompanyAddress(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="co-phone">Phone</Label>
                  <Input
                    id="co-phone"
                    value={companyPhoneNumber}
                    onChange={(e) => setCompanyPhoneNumber(e.target.value)}
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                  <div className="grid gap-2">
                    <Label htmlFor="co-province">Province</Label>
                    <Input
                      id="co-province"
                      value={companyProvince}
                      onChange={(e) => setCompanyProvince(e.target.value)}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="co-country">Country</Label>
                    <Input
                      id="co-country"
                      value={companyCountry}
                      onChange={(e) => setCompanyCountry(e.target.value)}
                    />
                  </div>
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
              </fieldset>

              <FeaturePickers
                includeFeatures={includeFeatures}
                excludeFeatures={excludeFeatures}
                onIncludeChange={setIncludeFeatures}
                onExcludeChange={setExcludeFeatures}
              />
            </form>
        </Modal>
      ) : null}

      {credentials ? (
        <CredentialModal
          open
          email={credentials.email}
          password={credentials.password}
          businessName={credentials.businessName}
          subdomain={credentials.subdomain}
          onClose={() => setCredentials(null)}
        />
      ) : null}
    </>
  );
}

export function FeaturePickers({
  includeFeatures,
  excludeFeatures,
  onIncludeChange,
  onExcludeChange,
}: {
  includeFeatures: ESubscriptionFeatures[];
  excludeFeatures: ESubscriptionFeatures[];
  onIncludeChange: (next: ESubscriptionFeatures[]) => void;
  onExcludeChange: (next: ESubscriptionFeatures[]) => void;
}) {
  return (
    <>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">Include features</legend>
        <p className="text-xs text-muted-foreground">
          Added on top of the subscription plan (once assigned).
        </p>
        <div className="flex flex-wrap gap-3">
          {FEATURE_OPTIONS.map((opt) => (
            <label
              key={`inc-${opt.value}`}
              className="flex items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                checked={includeFeatures.includes(opt.value)}
                onChange={(e) =>
                  onIncludeChange(
                    toggleInList(includeFeatures, opt.value, e.target.checked),
                  )
                }
              />
              {opt.label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">Exclude features</legend>
        <p className="text-xs text-muted-foreground">
          Removed from the subscription plan (once assigned).
        </p>
        <div className="flex flex-wrap gap-3">
          {FEATURE_OPTIONS.map((opt) => (
            <label
              key={`exc-${opt.value}`}
              className="flex items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                checked={excludeFeatures.includes(opt.value)}
                onChange={(e) =>
                  onExcludeChange(
                    toggleInList(excludeFeatures, opt.value, e.target.checked),
                  )
                }
              />
              {opt.label}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
