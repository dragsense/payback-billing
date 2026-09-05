import { OpsProvider } from "~/ops";
import { billingsPageOps } from "~/features/billings";

export function meta() {
  return [{ title: "Billings" }];
}

export default function BillingsRoute() {
  return (
    <OpsProvider store={billingsPageOps}>
      {({ components }) => components.listBillings}
    </OpsProvider>
  );
}
