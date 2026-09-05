import { OpsProvider } from "~/ops";
import { settingsPageOps } from "~/features/settings";

export function meta() {
  return [{ title: "Settings" }];
}

export default function SettingsRoute() {
  return (
    <OpsProvider store={settingsPageOps}>
      {({ components }) => components.getSettings}
    </OpsProvider>
  );
}
