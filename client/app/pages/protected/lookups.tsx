import { OpsProvider } from "~/ops";
import { lookupsPageOps } from "~/features/lookups";

export function meta() {
  return [{ title: "Lookups" }];
}

export default function LookupsRoute() {
  return (
    <OpsProvider store={lookupsPageOps}>
      {({ components }) => components.listLookups}
    </OpsProvider>
  );
}
