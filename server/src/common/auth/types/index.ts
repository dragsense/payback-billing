import type { Request } from "express";
import type { EAuthMethod } from "@payback-billing/contracts";
import type { UserEntity } from "../../base";

export type AuthenticatedRequest = Request & {
  user?: UserEntity;
  authMethod?: EAuthMethod;
  apiKeyScopes?: string[] | null;
  apiKeyId?: string;
  headers: Request["headers"] & {
    "x-api-key"?: string;
  };
};
