import { OpsProvider } from "~/ops";
import { filesPageOps } from "~/features/files";

export function meta() {
  return [{ title: "Files" }];
}

export default function FilesRoute() {
  return (
    <OpsProvider store={filesPageOps}>
      {({ components }) => components.listFiles}
    </OpsProvider>
  );
}
