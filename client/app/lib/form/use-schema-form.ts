import { zodResolver } from "@hookform/resolvers/zod";
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type UseFormReturn,
} from "react-hook-form";
import type { z } from "zod";
import { useI18n } from "~/hooks";
import type { FieldConfigMap } from "./field-config";
import {
  useSchemaFields,
  type SchemaFieldMap,
} from "./use-schema-fields";

type AnyZodSchema = z.ZodTypeAny;

export type UseSchemaFormOptions<TSchema extends AnyZodSchema> = {
  schema: TSchema;
  defaultValues?: Partial<z.infer<TSchema>>;
  mode?: "onChange" | "onBlur" | "onSubmit" | "onTouched" | "all";
  /**
   * Override UI per field for this form instance (options from API,
   * hide/disable rules, custom inputs). Schema field() is still the default.
   */
  fieldConfig?: FieldConfigMap<z.infer<TSchema> & FieldValues>;
  /**
   * How many levels of nested objects to walk, building a control per
   * dot-path leaf (`time.dateFormat`) instead of one control for the object
   * itself. `0` (default) keeps forms flat.
   */
  depth?: number;
};

export type UseSchemaFormResult<TFieldValues extends FieldValues> = {
  form: UseFormReturn<TFieldValues>;
  /** Map of field name → control node (layout freely). */
  fields: SchemaFieldMap;
  isSubmitting: boolean;
  isValid: boolean;
};

/**
 * RHF form bound to a Zod schema + generated field nodes.
 */
export function useSchemaForm<TSchema extends AnyZodSchema>({
  schema,
  defaultValues,
  mode = "onChange",
  depth,
  fieldConfig,
}: UseSchemaFormOptions<TSchema>): UseSchemaFormResult<z.infer<TSchema>> {
  type Values = z.infer<TSchema> & FieldValues;
  const { t } = useI18n();

  // Zod's own wording ("Expected string, received date") is for developers.
  // A message the schema wrote itself still wins over this map.
  const errorMap: z.ZodErrorMap = (issue, ctx) => {
    if (issue.code === "invalid_date") {
      return { message: t("common.validation.invalidDate") };
    }
    if (issue.code === "invalid_type") {
      if (issue.received === "undefined" || issue.received === "null") {
        return { message: t("common.validation.required") };
      }
      if (issue.expected === "date" || issue.received === "date") {
        return { message: t("common.validation.invalidDate") };
      }
      if (issue.expected === "number" || issue.received === "nan") {
        return { message: t("common.validation.invalidNumber") };
      }
      return { message: t("common.validation.invalidValue") };
    }
    return { message: ctx.defaultError };
  };

  const form = useForm<Values>({
    resolver: zodResolver(schema, { errorMap }),
    defaultValues: defaultValues as DefaultValues<Values> | undefined,
    mode,
    reValidateMode: "onChange",
  });

  const {
    register,
    control,
    formState: { errors, isSubmitting, isValid },
  } = form;

  const { fields } = useSchemaFields<Values>({
    schema,
    register,
    control,
    errors,
    depth,
    fieldConfig,
  });

  return {
    form,
    fields,
    isSubmitting,
    isValid,
  };
}
