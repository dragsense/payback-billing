import { useSearchParams } from "react-router";
import { OpsProvider } from "~/ops";
import { billingsPageOps } from "~/features/billings";

export function meta() {
  return [{ title: "Billings" }];
}

export default function BillingsRoute() {
  const [searchParams] = useSearchParams();
  const search = searchParams.get("search") ?? undefined;

  return (
    <OpsProvider
      store={billingsPageOps}
      initialParams={{ listBillings: { search, page: 1 } }}
    >
      {({ components }) => components.listBillings}
    </OpsProvider>
  );
}
