import type { ReactNode } from "react";
import { useWatch, type Control } from "react-hook-form";
import {
  createLookupFormSchema,
  type TCreateLookupFormData,
} from "@payback-billing/contracts";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { SchemaForm } from "~/components/form-ui";
import { FieldShell } from "~/lib/form";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isLookupKind } from "../api";
import { LOOKUP_TABS, lookupTabMeta, type LookupKind } from "../kinds";

function kindFromPayload(payload: unknown): LookupKind {
  if (
    payload &&
    typeof payload === "object" &&
    "kind" in payload &&
    isLookupKind((payload as { kind: unknown }).kind)
  ) {
    return (payload as { kind: LookupKind }).kind;
  }
  return "hs-codes";
}

/** Serial-no columns only apply to the sale-types catalog. */
function SaleTypeSerialFields({
  control,
  fields,
}: {
  control: Control<TCreateLookupFormData>;
  fields: Record<string, ReactNode>;
}) {
  const kind = useWatch({ control, name: "kind" }) as LookupKind;
  if (kind !== "sale-types") return null;
  return (
    <>
      {fields.registeredSerialNo}
      {fields.unregisteredSerialNo}
      {fields.rule}
    </>
  );
}

/** Label + placeholder depend on the selected `kind`, so this stays a custom render. */
function LookupValueField({
  control,
  name,
  value,
  onChange,
  onBlur,
  error,
  disabled,
}: {
  control: Control<TCreateLookupFormData>;
  name: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  error?: string;
  disabled: boolean;
}) {
  const { t } = useI18n();
  const kind = useWatch({ control, name: "kind" }) as LookupKind;
  const meta = lookupTabMeta(kind);

  return (
    <FieldShell name={name} label={t(meta.valueLabelKey)} error={error}>
      <Input
        id={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={kind === "rates" ? t("lookups.create.ratePlaceholder") : undefined}
        disabled={disabled}
        autoFocus
      />
    </FieldShell>
  );
}

export function CreateLookupModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const { t } = useI18n();
  const defaultKind = kindFromPayload(payload);

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t("lookups.create.title")}
      description={t("lookups.create.description")}
      onClose={close}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("lookups.create.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form="create-lookup-form" disabled={isPending}>
            {isPending ? t("lookups.create.submitting") : t("lookups.create.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={defaultKind}
        id="create-lookup-form"
        schema={createLookupFormSchema}
        defaultValues={{
          kind: defaultKind,
          value: "",
          registeredSerialNo: "",
          unregisteredSerialNo: "",
          rule: null,
        }}
        fieldConfig={{
          kind: {
            label: t("lookups.create.type"),
            options: LOOKUP_TABS.map((tab) => ({
              label: t(tab.labelKey),
              value: tab.kind,
            })),
          },
          value: {
            render: ({ control, name, field, error: fieldError, disabled }) => (
              <LookupValueField
                control={control}
                name={name}
                value={field.value ?? ""}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={fieldError}
                disabled={disabled}
              />
            ),
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit(values);
          close();
        }}
      >
        {({ fields, form }) => (
          <>
            {fields.kind}
            {fields.value}
            <SaleTypeSerialFields control={form.control} fields={fields} />
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
