import { EUserLevels } from "@payback-billing/contracts";
import { RequestContext } from "../../common/context";
import type { EntityService } from "../../common/database";
import { ClientEntity } from "../clients/entities";

/** Matches no row — the scope for a client user with no client record. */
const NO_CLIENT = "00000000-0000-0000-0000-000000000000";

/**
 * The `clientId` a subscription read must be narrowed to.
 *
 * `undefined` for staff and admins, who may read any client in the tenant.
 * For a signed-in CLIENT it is always their own client id, whatever the
 * request asked for — the read permission alone must never expose another
 * client's plans.
 */
export async function ownClientScope(
  entityService: EntityService,
): Promise<string | undefined> {
  if (RequestContext.get("userLevel") !== EUserLevels.CLIENT) return undefined;
  const userId = RequestContext.get("userId");
  if (!userId) return NO_CLIENT;
  const client = await entityService
    .getRepository(ClientEntity)
    .findOne({ where: { userId } });
  return client?.id ?? NO_CLIENT;
}
