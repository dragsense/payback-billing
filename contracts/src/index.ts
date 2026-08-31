/**
 * Shared Zod schemas and I* / E* / T* types for server and client.
 *
 *   common/     pagination, message
 *   features/   health, … (`interface.ts` per feature)
 */
export type {
  IMessageResponse,
  IPaginatedResponse,
  IPaginationMeta,
} from "./common/index";
export type { IHealth } from "./features/index";
