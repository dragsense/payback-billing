import type {
  ESubscriptionFeatures,
  IAuthUser,
  ILoginResponse,
} from "@payback-billing/contracts";
import type { UserEntity } from "../../../common/base";

/** Issued session: cookies carry tokens; JSON is moon-shaped. */
export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  response: ILoginResponse;
};

export function toAuthUser(
  user: UserEntity,
  subscriptionFeatures: ESubscriptionFeatures[] = [],
  businessId: string | null = null,
): IAuthUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    level: user.level,
    isActive: user.isActive,
    subscriptionFeatures,
    businessId,
  };
}
