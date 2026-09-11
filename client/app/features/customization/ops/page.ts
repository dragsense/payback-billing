import { createOps, pickOps } from "~/ops";
import { filesOpsCore } from "~/features/files";
import { customizationOpsCore } from "./core";

export const brandingPageOps = createOps({
  id: "branding-page",
  scope: "page",
  ops: {
    ...pickOps(customizationOpsCore, ["getBranding", "updateBranding"]),
    // Logo / favicon uploads — owned by files.
    ...pickOps(filesOpsCore, ["uploadFile"]),
  },
});
