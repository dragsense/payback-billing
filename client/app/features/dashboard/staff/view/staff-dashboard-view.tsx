import type { QueryOpComponentProps } from "~/ops";
import { BusinessDashboardView } from "../../business/view/business-dashboard-view";

/**
 * Staff see the business dashboard itself — same layout and filters — with
 * the revenue figures left out and their own collections in the lead card.
 */
export function StaffDashboardView(props: QueryOpComponentProps) {
  return <BusinessDashboardView {...props} staff />;
}
