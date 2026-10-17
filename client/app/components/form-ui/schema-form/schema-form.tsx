import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { Button } from "~/components/ui/button";
import {
  useSchemaForm,
  type SchemaFieldMap,
  type UseSchemaFormOptions,
  revealFirstError,
} from "~/lib/form";
import { cn } from "~/lib/utils";

type AnyZodSchema = z.ZodTypeAny;

export type SchemaFormRenderCtx<TSchema extends AnyZodSchema> = {
  /** Generated controls keyed by field name — place in any layout. */
  fields: SchemaFieldMap;
  form: UseFormReturn<z.infer<TSchema>>;
  isSubmitting: boolean;
  isValid: boolean;
};

export type SchemaFormProps<TSchema extends AnyZodSchema> =
  UseSchemaFormOptions<TSchema> & {
    onSubmit: (values: z.infer<TSchema>) => void | Promise<void>;
    /**
     * Custom body. You own field layout.
     * If omitted, all fields stack vertically.
     */
    children?: (ctx: SchemaFormRenderCtx<TSchema>) => ReactNode;
    /**
     * Open footer (buttons, notes, …). Receives the same ctx as children.
     * When omitted and there is no custom `children`, a default submit button is shown.
     */
    footer?:
      | ReactNode
      | ((ctx: SchemaFormRenderCtx<TSchema>) => ReactNode);
    /** Default submit button label when `footer` is omitted (auto-layout only). */
    submitLabel?: string;
    className?: string;
    /** Forwarded to the `<form>` element — lets a Modal footer button submit via `form="…"`. */
    id?: string;
  };

/**
 * Schema-driven form shell (UI only — logic in `~/lib/form`).
 *
 * Defaults from schema `field()`; per-form UI via `fieldConfig`:
 *
 * ```tsx
 * <SchemaForm
 *   schema={createTaskSchema}
 *   fieldConfig={{
 *     // Remote list → select (validation still string/id from schema)
 *     title: {
 *       type: "select",
 *       label: "Title",
 *       options: users.map((u) => ({ label: u.name, value: u.name })),
 *     },
 *     // Conditions from other fields
 *     progress: {
 *       hidden: (v) => v.status === "todo",
 *       disabled: (v) => v.status === "done",
 *     },
 *     // Fully custom control
 *     description: {
 *       render: ({ field, meta, error, disabled }) => (
 *         <MyEditor value={field.value} onChange={field.onChange} disabled={disabled} />
 *       ),
 *     },
 *   }}
 *   onSubmit={…}
 * />
 * ```
 */
export function SchemaForm<TSchema extends AnyZodSchema>({
  schema,
  onSubmit,
  defaultValues,
  mode,
  depth,
  fieldConfig,
  children,
  footer,
  submitLabel = "Submit",
  className,
  id,
}: SchemaFormProps<TSchema>) {
  const { form, fields, isSubmitting, isValid } = useSchemaForm({
    schema,
    defaultValues,
    mode,
    depth,
    fieldConfig,
  });

  const ctx: SchemaFormRenderCtx<TSchema> = {
    fields,
    form,
    isSubmitting,
    isValid,
  };

  const resolvedFooter =
    footer === undefined
      ? null
      : typeof footer === "function"
        ? footer(ctx)
        : footer;

  const defaultSubmit =
    !children && footer === undefined ? (
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Saving…" : submitLabel}
      </Button>
    ) : null;

  return (
    <form
      id={id}
      className={cn(!children && "space-y-4", className)}
      onSubmit={(event) => {
        // Validation is async; React clears `currentTarget` once dispatch ends.
        const target = event.currentTarget;
        return form.handleSubmit(
          async (values) => {
            await onSubmit(values);
          },
          () => revealFirstError(target),
        )(event);
      }}
    >
      {children ? children(ctx) : Object.values(fields)}
      {resolvedFooter}
      {defaultSubmit}
    </form>
  );
}
