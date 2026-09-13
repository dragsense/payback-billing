import {
  createLookupFormSchema,
  type TCreateLookupFormData,
} from "@payback-billing/contracts";
import { Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isLookupKind } from "../api";
import { lookupTabMeta, type LookupKind } from "../kinds";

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
  const kind = kindFromPayload(payload);
  const kindLabel = t(lookupTabMeta(kind).valueLabelKey);

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t("lookups.newKind", { kind: kindLabel })}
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
        key={kind}
        id="create-lookup-form"
        schema={createLookupFormSchema}
        defaultValues={
          {
            kind,
            value: "",
            registeredSerialNo: "",
            unregisteredSerialNo: "",
            rule: null,
          } satisfies TCreateLookupFormData
        }
        fieldConfig={{
          value: {
            label: kindLabel,
            ...(kind === "rates"
              ? { placeholder: t("lookups.create.ratePlaceholder") }
              : null),
          },
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ ...values, kind });
          close();
        }}
      >
        {({ fields }) => (
          <>
            {fields.value}
            {kind === "sale-types" ? (
              <>
                {fields.registeredSerialNo}
                {fields.unregisteredSerialNo}
                {fields.rule}
              </>
            ) : null}
          </>
        )}
      </SchemaForm>
    </Modal>
  );
}
