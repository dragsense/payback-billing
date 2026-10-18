import { useEffect, useState } from "react";
import {
  activateClientSubscriptionSchema,
  type IClient,
  type IClientSubscriptionPlan,
  type IPaginatedResponse,
} from "@payback-billing/contracts";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Switch } from "~/components/ui/switch";
import { SchemaForm } from "~/components/form-ui";
import { useI18n } from "~/hooks";
import { useDateFormat } from "~/features/settings";
import { OpsComponent, useOp, type MutationOpComponentProps } from "~/ops";

/** Supplies the client dropdown when the caller has no `clientId`. */
const CLIENT_LIST_OP = "listClients";

/**
 * client-subscription-plan's plans op. Picked into the page store, it brings
 * its own picker UI with it — this module mounts that op component and never
 * fetches plans or imports the cards itself.
 */
const PLANS_OP = "listClientSubscriptionPlanOptions";

type AssignPayload = {
  clientId?: string;
  /** Pre-selected plan when re-activating an existing subscription. */
  clientSubscriptionId?: string;
  /** Plan change: the active subscription (row id) being replaced. */
  replacesId?: string;
  /** That subscription's paid-through date — credited on a change, billing resumes after it on a reactivation. */
  accessUntil?: string | Date | null;
};

type ClientOption = { label: string; value: string };

/**
 * Activate a plan for a client. A client may hold several subscriptions; the
 * (client, plan) row is re-activated if it exists, otherwise created.
 *
 * The modal shapes itself from what the caller gives it:
 * - `clientId` on the payload → use it directly, no picker.
 * - no `clientId`, but the page's ops include `listClients` → ask which client.
 * - neither → say so, rather than submitting without a client.
 */
export function AssignSubscriptionModal(props: MutationOpComponentProps) {
  const { t } = useI18n();
  const { isOpen, payload, isError, error, close, store } = props;
  const clientId = (payload as AssignPayload | null)?.clientId ?? "";
  const isChange = Boolean((payload as AssignPayload | null)?.replacesId);
  /** Set by the form while the chosen plan is the one being replaced. */
  const [blocked, setBlocked] = useState(false);

  // Plain object lookup, so an absent op is a branch rather than a throw.
  const hasClientList = Boolean(store.config.ops[CLIENT_LIST_OP]);

  if (!isOpen) return null;

  return (
    <Modal
      open={isOpen}
      title={t(isChange ? "clientSubscriptions.upgrade.title" : "clientSubscriptions.assign.title")}
      description={t(
        isChange
          ? "clientSubscriptions.upgrade.description"
          : "clientSubscriptions.assign.description",
      )}
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : t("clientSubscriptions.assign.failed")
          : null
      }
      footer={
        clientId || hasClientList ? (
          <>
            <Button type="button" variant="outline" onClick={close}>
              {t("common.actions.cancel")}
            </Button>
            <Button
              type="submit"
              form="assign-sub-form"
              disabled={props.isPending || blocked}
            >
              {props.isPending
                ? t(isChange ? "clientSubscriptions.upgrade.submitting" : "clientSubscriptions.assign.submitting")
                : t(isChange ? "clientSubscriptions.upgrade.submit" : "clientSubscriptions.assign.submit")}
            </Button>
          </>
        ) : null
      }
    >
      {clientId ? (
        <AssignForm {...props} clientId={clientId} onBlockedChange={setBlocked} />
      ) : hasClientList ? (
        <AssignFormWithClientPicker {...props} onBlockedChange={setBlocked} />
      ) : (
        <p className="text-sm text-destructive">
          {t("clientSubscriptions.assign.noClientContext")}
        </p>
      )}
    </Modal>
  );
}

/**
 * Mounted only once the parent has confirmed `listClients` exists on the store,
 * so `useOp` — which throws on an unknown op — is safe here. Keeping the lookup
 * in a child is what lets the parent branch without a conditional hook.
 */
function AssignFormWithClientPicker(
  props: MutationOpComponentProps & { onBlockedChange: (blocked: boolean) => void },
) {
  const listOp = useOp(props.store, CLIENT_LIST_OP);

  useEffect(() => {
    if (listOp.kind === "query") listOp.setParams({ page: 1, limit: 100 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const page =
    listOp.kind === "query"
      ? (listOp.data as IPaginatedResponse<IClient> | undefined)
      : undefined;

  const clientOptions: ClientOption[] = (page?.data ?? []).map((client) => ({
    label: client.user
      ? `${client.user.firstName} ${client.user.lastName}`.trim() ||
        client.user.email
      : client.id,
    value: client.id,
  }));

  return <AssignForm {...props} clientId="" clientOptions={clientOptions} />;
}

function AssignForm({
  store,
  submit,
  payload,
  close,
  clientId,
  clientOptions,
  onBlockedChange,
}: MutationOpComponentProps & {
  clientId: string;
  /** Present only when the client is chosen here rather than supplied. */
  clientOptions?: ClientOption[];
  onBlockedChange: (blocked: boolean) => void;
}) {
  const { t } = useI18n();
  const { formatDate } = useDateFormat();
  const opened = payload as AssignPayload | null;
  const paidUntil =
    opened?.accessUntil && new Date(opened.accessUntil).getTime() > Date.now()
      ? opened.accessUntil
      : null;
  /** Handed over by the plans op's picker; only the signup fee is read. */
  const [selectedPlan, setSelectedPlan] =
    useState<IClientSubscriptionPlan | null>(null);

  return (
    <SchemaForm
      id="assign-sub-form"
      schema={activateClientSubscriptionSchema}
      defaultValues={{
        clientId,
        clientSubscriptionId:
          (payload as AssignPayload | null)?.clientSubscriptionId ?? "",
        replacesId: opened?.replacesId,
        includeSignupFee: false,
      }}
      fieldConfig={{
        // Hidden when handed a client; a real select when choosing one.
        clientId: clientOptions
          ? {
              type: "select",
              label: t("clientSubscriptions.assign.client"),
              placeholder: t("clientSubscriptions.assign.selectClient"),
              options: clientOptions,
            }
          : { type: "hidden" },
        clientSubscriptionId: {
          label: t("clientSubscriptions.assign.plan"),
          render: ({ field }) => (
            <OpsComponent
              store={store}
              name={PLANS_OP}
              field={{
                name: field.name,
                value: field.value ?? "",
                onChange: field.onChange,
                onSelectRecord: (plan) =>
                  setSelectedPlan(
                    (plan as IClientSubscriptionPlan | null) ?? null,
                  ),
              }}
            />
          ),
        },
        includeSignupFee: { hidden: true },
      }}
      className="grid gap-4"
      onSubmit={async (values) => {
        await submit(values);
        close();
      }}
    >
      {({ fields, form }) => {
        const includeSignupFee = form.watch("includeSignupFee");

        return (
          <>
            {fields.clientId}
            {fields.clientSubscriptionId}
            {/* Timezone comes from the browser via the X-Timezone header. */}
            <AssignNotice
              opened={opened}
              planId={form.watch("clientSubscriptionId")}
              paidUntil={paidUntil ? formatDate(paidUntil) : null}
              onBlockedChange={onBlockedChange}
            />
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={Boolean(includeSignupFee)}
                disabled={!selectedPlan?.signupFee}
                onCheckedChange={(checked) =>
                  form.setValue("includeSignupFee", checked, {
                    shouldValidate: true,
                  })
                }
              />
              {t("clientSubscriptions.assign.includeSignupFee")}
              {selectedPlan?.signupFee != null
                ? ` (${Number(selectedPlan.signupFee).toFixed(2)} ${selectedPlan.billingCurrency})`
                : ` (${t("clientSubscriptions.assign.noFeeOnPlan")})`}
            </label>
          </>
        );
      }}
    </SchemaForm>
  );
}

/**
 * What submitting does to the subscription the modal was opened from:
 * - plan change → the plan being replaced can't be picked again; otherwise
 *   its unused paid time is credited on the new plan's first invoice.
 * - reactivation with paid time left → billing resumes once it runs out.
 */
function AssignNotice({
  opened,
  planId,
  paidUntil,
  onBlockedChange,
}: {
  opened: AssignPayload | null;
  planId: string;
  /** Formatted paid-through date, when it is still in the future. */
  paidUntil: string | null;
  onBlockedChange: (blocked: boolean) => void;
}) {
  const { t } = useI18n();
  const isChange = Boolean(opened?.replacesId);
  const samePlan = Boolean(planId) && planId === opened?.clientSubscriptionId;
  const blocked = isChange && samePlan;

  useEffect(() => {
    onBlockedChange(blocked);
    return () => onBlockedChange(false);
  }, [blocked, onBlockedChange]);

  if (blocked) {
    return (
      <p className="text-sm text-destructive">
        {t("clientSubscriptions.upgrade.samePlan")}
      </p>
    );
  }
  if (!paidUntil || (!isChange && !samePlan)) return null;
  return (
    <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
      {t(
        isChange
          ? "clientSubscriptions.upgrade.credit"
          : "clientSubscriptions.assign.resumesAfterPaid",
        { date: paidUntil },
      )}
    </p>
  );
}
