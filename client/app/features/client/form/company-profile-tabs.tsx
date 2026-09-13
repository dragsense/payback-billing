import { useMemo, useState } from "react";
import {
  EIntegrationType,
  type ICompanyInformation,
  type TCompanyInformationProfilesData,
} from "@payback-billing/contracts";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { FieldShell } from "~/lib/form";
import { useI18n } from "~/hooks";

/** The default profile's tab key — `integrationType` is `null` on the wire. */
export const DEFAULT_PROFILE_KEY = "DEFAULT";

export type CompanyProfileKey = typeof DEFAULT_PROFILE_KEY | EIntegrationType;

export type CompanyProfileValues = {
  companyName: string;
  ntn: string;
  strn: string;
  companyAddress: string;
  companyPhoneNumber: string;
  companyProvince: string;
  companyCountry: string;
  bankNotes: string;
  isRegistered: boolean;
};

const EMPTY_PROFILE: CompanyProfileValues = {
  companyName: "",
  ntn: "",
  strn: "",
  companyAddress: "",
  companyPhoneNumber: "",
  companyProvince: "",
  companyCountry: "",
  bankNotes: "",
  isRegistered: false,
};

const toValues = (row: ICompanyInformation): CompanyProfileValues => ({
  companyName: row.companyName ?? "",
  ntn: row.ntn ?? "",
  strn: row.strn ?? "",
  companyAddress: row.companyAddress ?? "",
  companyPhoneNumber: row.companyPhoneNumber ?? "",
  companyProvince: row.companyProvince ?? "",
  companyCountry: row.companyCountry ?? "",
  bankNotes: row.bankNotes ?? "",
  isRegistered: Boolean(row.isRegistered),
});

/** A tab the user never filled in must not create an empty profile row. */
const isBlank = (values: CompanyProfileValues): boolean =>
  !values.companyName.trim() &&
  !values.ntn.trim() &&
  !values.strn.trim() &&
  !values.companyAddress.trim() &&
  !values.companyPhoneNumber.trim() &&
  !values.companyProvince.trim() &&
  !values.companyCountry.trim() &&
  !values.bankNotes.trim() &&
  !values.isRegistered;

export type CompanyProfilesState = {
  values: Record<string, CompanyProfileValues>;
  setValues: (
    key: CompanyProfileKey,
    patch: Partial<CompanyProfileValues>,
  ) => void;
  /** `companyProfiles` for the create/update client payload. */
  toPayload: () => TCompanyInformationProfilesData;
};

/**
 * Holds one set of company fields per tab. The tabs are the client's default
 * profile plus one per integration the business has enabled — the same rule
 * the server enforces on write, so a tab is never offered for an integration
 * the API would reject.
 */
export function useCompanyProfiles(
  integrationTypes: EIntegrationType[],
  existing: ICompanyInformation[] = [],
): CompanyProfilesState {
  const [values, setAll] = useState<Record<string, CompanyProfileValues>>({});

  // Existing rows seed the form once loaded, without clobbering edits in
  // progress: a key already present in local state wins.
  const seeded = useMemo(() => {
    const base: Record<string, CompanyProfileValues> = {
      [DEFAULT_PROFILE_KEY]: EMPTY_PROFILE,
    };
    for (const type of integrationTypes) base[type] = EMPTY_PROFILE;
    for (const row of existing) {
      base[row.integrationType ?? DEFAULT_PROFILE_KEY] = toValues(row);
    }
    return { ...base, ...values };
  }, [integrationTypes, existing, values]);

  return {
    values: seeded,
    setValues: (key, patch) =>
      setAll((prev) => ({
        ...prev,
        [key]: { ...(seeded[key] ?? EMPTY_PROFILE), ...patch },
      })),
    toPayload: () => {
      const keys: CompanyProfileKey[] = [
        DEFAULT_PROFILE_KEY,
        ...integrationTypes,
      ];
      return keys
        .filter(
          (key) =>
            key === DEFAULT_PROFILE_KEY ||
            !isBlank(seeded[key] ?? EMPTY_PROFILE),
        )
        .map((key) => {
          const v = seeded[key] ?? EMPTY_PROFILE;
          return {
            integrationType: key === DEFAULT_PROFILE_KEY ? null : key,
            companyName: v.companyName.trim() || undefined,
            ntn: v.ntn.trim() || null,
            strn: v.strn.trim() || null,
            companyAddress: v.companyAddress.trim() || null,
            companyPhoneNumber: v.companyPhoneNumber.trim() || null,
            companyProvince: v.companyProvince.trim() || null,
            companyCountry: v.companyCountry.trim() || null,
            bankNotes: v.bankNotes.trim() || null,
            isRegistered: v.isRegistered,
          };
        });
    },
  };
}

/**
 * Company information as one tab per profile. Rendered inside another form's
 * markup rather than as its own `SchemaForm` — all tabs submit together with
 * the client, so the state lives in `useCompanyProfiles` above.
 */
export function CompanyProfileTabs({
  integrationTypes,
  state,
}: {
  integrationTypes: EIntegrationType[];
  state: CompanyProfilesState;
}) {
  const { t } = useI18n();
  const [tab, setTab] = useState<string>(DEFAULT_PROFILE_KEY);

  const keys: CompanyProfileKey[] = [DEFAULT_PROFILE_KEY, ...integrationTypes];

  // With no integrations there is nothing to switch between — show the plain
  // form rather than a single pointless tab.
  const body = (key: CompanyProfileKey) => {
    const values = state.values[key] ?? EMPTY_PROFILE;
    const set = (patch: Partial<CompanyProfileValues>) =>
      state.setValues(key, patch);
    const id = (name: string) => `company-${key}-${name}`;

    return (
      <div className="grid gap-4">
        {key !== DEFAULT_PROFILE_KEY ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-muted/20 p-3">
            <p className="text-sm text-muted-foreground">
              {t("clients.company.integrationHint", { integration: key })}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                set(state.values[DEFAULT_PROFILE_KEY] ?? EMPTY_PROFILE)
              }
            >
              {t("clients.company.copyFromDefault")}
            </Button>
          </div>
        ) : null}

        <FieldShell
          name={id("companyName")}
          label={t("clients.fields.companyName")}
        >
          <Input
            id={id("companyName")}
            value={values.companyName}
            onChange={(e) => set({ companyName: e.target.value })}
          />
        </FieldShell>

        <FieldShell name={id("ntn")} label={t("clients.fields.ntn")}>
          <Input
            id={id("ntn")}
            value={values.ntn}
            onChange={(e) => set({ ntn: e.target.value })}
          />
        </FieldShell>

        <FieldShell name={id("strn")} label={t("clients.fields.strn")}>
          <Input
            id={id("strn")}
            value={values.strn}
            onChange={(e) => set({ strn: e.target.value })}
          />
        </FieldShell>

        <FieldShell name={id("address")} label={t("clients.fields.address")}>
          <Input
            id={id("address")}
            value={values.companyAddress}
            onChange={(e) => set({ companyAddress: e.target.value })}
          />
        </FieldShell>

        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          <FieldShell name={id("phone")} label={t("clients.fields.phone")}>
            <Input
              id={id("phone")}
              value={values.companyPhoneNumber}
              onChange={(e) => set({ companyPhoneNumber: e.target.value })}
            />
          </FieldShell>
          <FieldShell
            name={id("province")}
            label={t("clients.fields.province")}
          >
            <Input
              id={id("province")}
              value={values.companyProvince}
              onChange={(e) => set({ companyProvince: e.target.value })}
            />
          </FieldShell>
        </div>

        <FieldShell name={id("country")} label={t("clients.fields.country")}>
          <Input
            id={id("country")}
            value={values.companyCountry}
            onChange={(e) => set({ companyCountry: e.target.value })}
          />
        </FieldShell>

        <FieldShell
          name={id("bankNotes")}
          label={t("clients.fields.bankNotes")}
        >
          <Textarea
            id={id("bankNotes")}
            value={values.bankNotes}
            onChange={(e) => set({ bankNotes: e.target.value })}
          />
        </FieldShell>

        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={values.isRegistered}
            onCheckedChange={(checked) => set({ isRegistered: checked })}
          />
          {t("clients.fields.isRegistered")}
        </label>
      </div>
    );
  };

  if (integrationTypes.length === 0) return body(DEFAULT_PROFILE_KEY);

  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList>
        {keys.map((key) => (
          <TabsTrigger key={key} value={key}>
            {key === DEFAULT_PROFILE_KEY
              ? t("clients.company.defaultTab")
              : key}
          </TabsTrigger>
        ))}
      </TabsList>
      {keys.map((key) => (
        <TabsContent key={key} value={key} className="pt-2">
          {body(key)}
        </TabsContent>
      ))}
    </Tabs>
  );
}
