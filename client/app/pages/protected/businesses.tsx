import { OpsProvider } from "~/ops";
import { businessesListOps } from "~/features/business";

export function meta() {
  return [{ title: "Businesses" }];
}

export default function BusinessesPage() {
  return (
    <OpsProvider store={businessesListOps}>
      {({ components }) => components.listBusinesses}
    </OpsProvider>
  );
}
