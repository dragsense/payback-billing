import { pickOps, type OpConfig } from "~/ops";
import { userOpsCore } from "./core";

/**
 * What the shared owner block needs: the people to choose from.
 *
 * Any form offering "create a new owner or pick an existing one" mounts
 * `OwnerFields`, so it picks this bundle rather than the op directly — the op is
 * a dependency of that block, not of the page.
 */
export const ownerFieldsOps = (): Record<string, OpConfig> =>
  pickOps(userOpsCore, ["pickUser"]);

/** Editing the person behind a record, from a detail page. */
export const userEditOps = (): Record<string, OpConfig> =>
  pickOps(userOpsCore, ["updateUser"]);
