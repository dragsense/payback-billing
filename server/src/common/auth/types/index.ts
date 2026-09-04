import type { Request } from "express";
import type { UserEntity } from "../../base";

export type AuthenticatedRequest = Request & {
  user?: UserEntity;
};
