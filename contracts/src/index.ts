/**
 * Shared Zod schemas and I* / E* / T* types for server and client.
 *
 *   common/     pagination, message, list query base
 *   features/   health, auth, user, …
 *   lib/        pagination helpers, filter meta
 */
export type {
  IMessageResponse,
  IPaginatedResponse,
  IPaginationMeta,
  TGetQuery,
  TListQuery,
} from "./common/index";
export {
  getQuerySchema,
  listQuerySchema,
  queryStringArraySchema,
} from "./common/index";
export type {
  IHealth,
  IAuthUser,
  ILoginResponse,
  IOtpChallenge,
  ICsrfTokenResponse,
  TLoginData,
  TEmailLoginData,
  TVerifyOtpData,
} from "./features/index";
export {
  EOtpPurpose,
  EUserLevels,
  loginSchema,
  emailLoginSchema,
  verifyOtpSchema,
  authUserSchema,
  loginResponseSchema,
  otpChallengeSchema,
  csrfTokenResponseSchema,
} from "./features/index";
export type { TListFilterSpec, TQueryFilterKind, IPageParams } from "./lib/index";
export {
  buildPaginatedResponse,
  buildPaginationMeta,
  normalizePageParams,
  pageOffset,
} from "./lib/index";
