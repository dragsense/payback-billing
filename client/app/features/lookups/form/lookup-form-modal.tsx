import {
  createLookupFormSchema,
  type TCreateLookupFormData,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import type { MutationOpComponentProps } from "~/ops";
import { isLookupKind } from "../api";
import { lookupTabMeta, type LookupKind } from "../kinds";
import { lookupPickerField } from "../view/lookup-fields";

/**
 * What the form submits: the catalogue form's own fields, plus the row's id when
 * an existing value is being edited.
 *
 * Exported so the ops that receive it read this rather than restating the shape.
 */
export type TLookupFormVars = TCreateLookupFormData & { id?: string };

/** The row being edited, when the payload carries one. */
export type LookupRow = {
  id: string;
  value: string;
  registeredSerialNo?: string | null;
  unregisteredSerialNo?: string | null;
  rule?: string | null;
  countryId?: string | null;
};

function rowFromPayload(payload: unknown): LookupRow | null {
  if (payload && typeof payload === "object" && "row" in payload) {
    const row = (payload as { row: unknown }).row;
    if (row && typeof row === "object" && "id" in row) return row as LookupRow;
  }
  return null;
}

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

/**
 * Create or edit a catalogue value — one form for both, because the fields are
 * identical and only the title and submit label differ.
 *
 * Which one it is comes from the payload: a payload carrying a `row` is an edit,
 * anything else is a create. Both the create and the update op mount this same
 * component, and only one of them can be open at a time.
 */
export function LookupFormModal({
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
  const kind = kindFromPayload(payload);
  const kindLabel = t(lookupTabMeta(kind).valueLabelKey);
  const row = rowFromPayload(payload);
  const isEdit = row !== null;
  const formId = isEdit ? "edit-lookup-form" : "create-lookup-form";
  const hasCountryPicker = Boolean(store.config.ops.pickCountryId);

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={
        isEdit
          ? t("lookups.editKind", { kind: kindLabel })
          : t("lookups.newKind", { kind: kindLabel })
      }
      description={t(
        isEdit ? "lookups.edit.description" : "lookups.create.description",
      )}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t(isEdit ? "lookups.edit.failed" : "lookups.create.failed")
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            {t("common.actions.cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending
              ? t(isEdit ? "lookups.edit.submitting" : "lookups.create.submitting")
              : t(isEdit ? "lookups.edit.submit" : "lookups.create.submit")}
          </Button>
        </>
      }
    >
      <SchemaForm
        key={`${kind}:${row?.id ?? "new"}`}
        id={formId}
        schema={createLookupFormSchema}
        defaultValues={
          {
            kind,
            value: row?.value ?? "",
            registeredSerialNo: row?.registeredSerialNo ?? "",
            unregisteredSerialNo: row?.unregisteredSerialNo ?? "",
            rule: (row?.rule ?? null) as TCreateLookupFormData["rule"],
            countryId: row?.countryId ?? undefined,
          } satisfies TCreateLookupFormData
        }
        fieldConfig={{
          value: {
            label: kindLabel,
            ...(kind === "rates"
              ? { placeholder: t("lookups.create.ratePlaceholder") }
              : null),
          },
          // A province belongs to a country, so it is picked by id here.
          countryId: lookupPickerField<TCreateLookupFormData>(store, "pickCountryId", {
            label: t("lookups.kindValues.country"),
          }),
        }}
        className="grid gap-4"
        onSubmit={async (values) => {
          await submit({ ...values, kind, id: row?.id });
          close();
        }}
      >
        {({ fields }) => (
          <>
            {/* Country first — the province belongs to it.

                The picker comes from `countryIdPickerOps`, which only the
                lookups page carries; elsewhere this op exists solely for a
                catalogue picker's inline create and can never reach this
                branch. Saying so beats rendering a dead required field. */}
            {kind === "provinces" ? (
              hasCountryPicker ? (
                fields.countryId
              ) : (
                <p className="text-sm text-destructive">
                  {t("lookups.province.pickerUnavailable")}
                </p>
              )
            ) : null}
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
