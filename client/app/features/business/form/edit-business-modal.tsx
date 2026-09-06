import { useEffect, useState } from "react";
import {
  type ESubscriptionFeatures,
  type IBusiness,
  type TCreateCompanyInformationData,
  type TUpdateBusinessData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { businessesService } from "../api";
import { FeaturePickers } from "./create-business-modal";

type BusinessOwner = {
  email?: string;
  firstName?: string;
  lastName?: string;
};

type CompanyInfo = {
  companyName?: string | null;
  ntn?: string | null;
  companyAddress?: string | null;
  companyPhoneNumber?: string | null;
  companyProvince?: string | null;
  companyCountry?: string | null;
  isRegistered?: boolean;
  bankNotes?: string | null;
};

function isBusiness(value: unknown): value is IBusiness {
  return Boolean(
    value && typeof value === "object" && "id" in value && "name" in value,
  );
}

export function EditBusinessModal({
  isOpen,
  isError,
  error,
  close,
  submit,
  isPending,
  payload,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const row = isBusiness(payload) ? payload : null;
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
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

  useEffect(() => {
    if (!isOpen || !row) return;
    let cancelled = false;

    setLoading(true);
    setLoadError(null);
    void businessesService
      .getOne(row.id, { _relations: ["user"] })
      .then((detail) => {
        if (cancelled) return;
        const owner = (detail as { user?: BusinessOwner | null }).user;
        const co = (
          detail as { companyInformation?: CompanyInfo | null }
        ).companyInformation;
        setName(detail.name);
        setSubdomain(detail.subdomain ?? "");
        setIncludeFeatures(detail.includeFeatures ?? []);
        setExcludeFeatures(detail.excludeFeatures ?? []);
        setEmail(owner?.email ?? "");
        setFirstName(owner?.firstName ?? "");
        setLastName(owner?.lastName ?? "");
        setCompanyName(co?.companyName ?? "");
        setNtn(co?.ntn ?? "");
        setCompanyAddress(co?.companyAddress ?? "");
        setCompanyPhoneNumber(co?.companyPhoneNumber ?? "");
        setCompanyProvince(co?.companyProvince ?? "");
        setCompanyCountry(co?.companyCountry ?? "");
        setIsRegistered(co?.isRegistered ?? false);
        setBankNotes(co?.bankNotes ?? "");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(
          err instanceof Error ? err.message : t("businesses.edit.loadFailed"),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, row?.id]);

  if (!isOpen || !row) return null;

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

    const body: TUpdateBusinessData & { id: string } = {
      id: row.id,
      name: name.trim(),
      subdomain: subdomain.trim().toLowerCase() || null,
      includeFeatures,
      excludeFeatures,
      user: {
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      },
      companyInformation,
    };
    await submit(body);
    close();
  };

  return (
    <Modal
      open={isOpen}
      title={t("businesses.edit.title")}
      description={t("businesses.edit.description")}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("businesses.edit.failed")
          : null
      }
      footer={
        loading || loadError ? null : (
          <>
            <Button type="button" variant="outline" onClick={close}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="submit" form="edit-business-form" disabled={isPending}>
              {isPending
                ? t("businesses.edit.submitting")
                : t("businesses.edit.submit")}
            </Button>
          </>
        )
      }
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">{t("businesses.edit.loading")}</p>
      ) : loadError ? (
        <p className="text-sm text-destructive">{loadError}</p>
      ) : (
        <form
          id="edit-business-form"
          className="grid gap-4"
          onSubmit={(e) => void onSubmit(e)}
        >
            <div className="grid gap-2">
              <Label htmlFor="edit-biz-name">{t("businesses.fields.businessName")}</Label>
              <Input
                id="edit-biz-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-biz-subdomain">{t("businesses.fields.subdomain")}</Label>
              <Input
                id="edit-biz-subdomain"
                value={subdomain}
                onChange={(e) => setSubdomain(e.target.value.toLowerCase())}
                pattern="^[a-z0-9]([a-z0-9-]*[a-z0-9])?$"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
              <div className="grid gap-2">
                <Label htmlFor="edit-biz-first">{t("businesses.fields.ownerFirstName")}</Label>
                <Input
                  id="edit-biz-first"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-biz-last">{t("businesses.fields.ownerLastName")}</Label>
                <Input
                  id="edit-biz-last"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-biz-email">{t("businesses.fields.ownerEmail")}</Label>
              <Input
                id="edit-biz-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <fieldset className="grid gap-3 rounded-lg border border-border/60 p-3">
              <legend className="px-1 text-sm font-medium">
                {t("businesses.create.companyInformation")}
              </legend>
              <div className="grid gap-2">
                <Label htmlFor="edit-co-name">{t("businesses.fields.companyName")}</Label>
                <Input
                  id="edit-co-name"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="edit-co-ntn">{t("businesses.fields.ntn")}</Label>
                  <Input
                    id="edit-co-ntn"
                    value={ntn}
                    onChange={(e) => setNtn(e.target.value.toUpperCase())}
                    placeholder={t("businesses.fields.ntnPlaceholder")}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-co-address">{t("businesses.fields.address")}</Label>
                <Input
                  id="edit-co-address"
                  value={companyAddress}
                  onChange={(e) => setCompanyAddress(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-co-phone">{t("businesses.fields.phone")}</Label>
                <Input
                  id="edit-co-phone"
                  value={companyPhoneNumber}
                  onChange={(e) => setCompanyPhoneNumber(e.target.value)}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="edit-co-province">{t("businesses.fields.province")}</Label>
                  <Input
                    id="edit-co-province"
                    value={companyProvince}
                    onChange={(e) => setCompanyProvince(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-co-country">{t("businesses.fields.country")}</Label>
                  <Input
                    id="edit-co-country"
                    value={companyCountry}
                    onChange={(e) => setCompanyCountry(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-co-bank">{t("businesses.fields.bankNotes")}</Label>
                <Input
                  id="edit-co-bank"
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
            </fieldset>

            <FeaturePickers
              includeFeatures={includeFeatures}
              excludeFeatures={excludeFeatures}
              onIncludeChange={setIncludeFeatures}
              onExcludeChange={setExcludeFeatures}
            />
        </form>
      )}
    </Modal>
  );
}
