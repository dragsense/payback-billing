import {
  EIntegrationType,
  ESubscriptionFeatures,
  ESubscriptionFrequency,
} from "@payback-billing/contracts";
import { useI18n } from "~/hooks";
import {
  FEATURE_OPTIONS,
  FREQUENCY_LABEL_KEYS,
  FREQUENCY_OPTIONS,
  toggleInList,
} from "./options";

/** Checkbox picker for the schema's hidden `frequency` field. */
export function FrequencyPicker({
  value,
  onChange,
}: {
  value: ESubscriptionFrequency[];
  onChange: (next: ESubscriptionFrequency[]) => void;
}) {
  const { t } = useI18n();
  const list = value ?? [];

  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-medium">
        {t("subscriptions.fields.frequency")}
      </legend>
      <div className="flex flex-wrap gap-3">
        {FREQUENCY_OPTIONS.map((option) => (
          <label key={option} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={list.includes(option)}
              onChange={(e) =>
                onChange(toggleInList(list, option, e.target.checked))
              }
            />
            {t(FREQUENCY_LABEL_KEYS[option])}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Checkbox picker for the schema's hidden `features` field. */
export function FeaturesPicker({
  value,
  onChange,
}: {
  value: ESubscriptionFeatures[];
  onChange: (next: ESubscriptionFeatures[]) => void;
}) {
  const { t } = useI18n();
  const list = value ?? [];

  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-medium">
        {t("subscriptions.fields.features")}
      </legend>
      <div className="flex flex-wrap gap-3">
        {FEATURE_OPTIONS.map((opt) => (
          <label key={opt.value} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={list.includes(opt.value)}
              onChange={(e) =>
                onChange(toggleInList(list, opt.value, e.target.checked))
              }
            />
            {t(opt.labelKey)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Checkbox picker for the schema's hidden `integrationTypes` field. */
export function IntegrationTypesPicker({
  value,
  onChange,
}: {
  value: EIntegrationType[];
  onChange: (next: EIntegrationType[]) => void;
}) {
  const { t } = useI18n();
  const list = value ?? [];

  return (
    <fieldset className="grid gap-2">
      <legend className="text-sm font-medium">
        {t("subscriptions.fields.integrationTypes")}
      </legend>
      <div className="flex flex-wrap gap-3">
        {Object.values(EIntegrationType).map((option) => (
          <label key={option} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={list.includes(option)}
              onChange={(e) =>
                onChange(toggleInList(list, option, e.target.checked))
              }
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
