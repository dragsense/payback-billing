import { useEffect, useState } from "react";
import {
  ESubscriptionFeatures,
  EUserLevels,
  type IClientReceiptCollectedSummary,
  type IClientReceipt,
  type IPaginatedResponse,
  type IStaff,
} from "@payback-billing/contracts";
import { useSession } from "~/features/auth";
import { UserSummarySection } from "~/features/user";
import { useI18n } from "~/hooks";
import { useMaybeOp, useOp, type QueryOpComponentProps } from "~/ops";
import { ReceiptsSection } from "./sections/receipts-section";
import { CollectedSection } from "./sections/collected-section";
import { PaySection } from "./sections/pay-section";
import { PaymentsSection } from "./sections/payments-section";
import { StaffDetailNav, type StaffTab } from "./staff-detail-nav";
import { StaffDetailSidebar } from "./staff-detail-sidebar";
import { StaffPortalSection } from "./staff-portal-section";

export function StaffDetail({
  data,
  isPending,
  isError,
  error,
  store,
}: QueryOpComponentProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<StaffTab>("salary");
  const receiptsOp = useOp(store, "listClientReceiptsCollectedBy");
  const collectedOp = useOp(store, "getClientReceiptsCollected");
  const editStaff = useMaybeOp(store, "updateStaff");
  const editUser = useMaybeOp(store, "updateUser");
  const editPayment = useMaybeOp(store, "updateStaffPayment");
  // Roles and direct permissions are a plan feature — the same rule the staff
  // form applies before it shows those fields.
  const session = useSession();
  const hasRolesFeature =
    session?.user.level === EUserLevels.PLATFORM_OWNER ||
    Boolean(
      session?.user.subscriptionFeatures?.includes(ESubscriptionFeatures.ROLES),
    );

  const staff = data as IStaff | null | undefined;

  useEffect(() => {
    if (staff?.userId && receiptsOp.kind === "query") {
      receiptsOp.setParams({
        collectedByUserId: staff.userId,
        page: 1,
        limit: 10,
      });
    }
    if (staff?.userId && collectedOp.kind === "query") {
      collectedOp.setParams({ userId: staff.userId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff?.userId]);

  const errorMessage =
    isError && error instanceof Error
      ? error.message
      : isError
        ? t("staff.detail.loadFailed")
        : null;

  if (isPending && !staff) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("staff.detail.loading")}
      </p>
    );
  }

  if (errorMessage || !staff) {
    return (
      <p className="text-sm text-destructive">
        {errorMessage ?? t("staff.detail.notFound")}
      </p>
    );
  }

  const receiptsPage =
    receiptsOp.kind === "query"
      ? (receiptsOp.data as IPaginatedResponse<IClientReceipt> | undefined)
      : undefined;
  const receipts = receiptsPage?.data ?? [];

  const collectedSummary =
    collectedOp.kind === "query"
      ? (collectedOp.data as IClientReceiptCollectedSummary | null | undefined)
      : undefined;

  // The server leaves the pay fields off for anyone without `staff:view_pay`
  // — no pay type means no salary tab, whatever tab was last picked.
  const canSeePay = Boolean(staff.payType);
  const openTab: StaffTab = canSeePay ? tab : "collections";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
      <StaffDetailSidebar
        staff={staff}
        onEdit={
          editStaff?.kind === "mutation" && editStaff.allowed
            ? () => editStaff.open(staff)
            : undefined
        }
        onAssign={
          editStaff?.kind === "mutation" && editStaff.allowed && hasRolesFeature
            ? (access) => editStaff.open({ ...staff, access })
            : undefined
        }
      >
        {/* Which section is open; its content sits on the right, under the
            person — the same arrangement as the business and client pages. */}
        <StaffDetailNav
          value={openTab}
          onChange={setTab}
          hidden={canSeePay ? [] : ["salary"]}
        />
        <StaffPortalSection store={store} staff={staff} />
      </StaffDetailSidebar>

      <div className="min-w-0 space-y-6">
        {/* Pinned on top, as on the client page. The link leads to the user
            page, where the profile and login state live, keyed on `userId`. */}
        <UserSummarySection
          store={store}
          userId={staff.userId}
          title={t("users.detail.title")}
          fallback={staff.user}
          onEdit={
            editUser?.kind === "mutation" && editUser.allowed
              ? (user) => editUser.open({ user })
              : undefined
          }
        />
        {openTab === "salary" ? (
          <>
            <PaySection store={store} staff={staff} />
            <PaymentsSection
              payments={staff.payments ?? []}
              currencySymbol={staff.currencySymbol}
              onEdit={
                editPayment?.kind === "mutation" && editPayment.allowed
                  ? (payment) => editPayment.open({ staff, payment })
                  : undefined
              }
            />
          </>
        ) : null}
        {openTab === "collections" ? (
          <>
            <CollectedSection
              summary={collectedSummary}
              defaultCurrency={staff.currency}
              isPending={
                collectedOp.kind === "query" ? collectedOp.isPending : false
              }
            />
            {receiptsOp.allowed ? (
              <ReceiptsSection receipts={receipts} />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
