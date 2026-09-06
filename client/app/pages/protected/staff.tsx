import { useSearchParams } from "react-router";
import { OpsProvider } from "~/ops";
import { staffListOps } from "~/features/staff";

export function meta() {
  return [{ title: "Staff" }];
}

export default function StaffPage() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;

  return (
    <OpsProvider
      store={staffListOps}
      initialParams={{ listStaff: { search, page: 1 } }}
    >
      {({ components }) => components.listStaff}
    </OpsProvider>
  );
}
