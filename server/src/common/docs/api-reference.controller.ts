import { Controller, Get, Req, Res } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { ESubscriptionFeatures, EUserLevels } from "@payback-billing/contracts";
import type { Request, Response } from "express";
import { JwtOnly, RequireFeatures, RequireUserLevels } from "../auth";
import { SkipEncryption } from "../security";
import { sendApiKeyReference } from "./api-key-reference";

/**
 * The Scalar reference for the API-key endpoints, for signed-in business
 * admins whose plan has API keys. Opened as a plain browser tab (cookie
 * session), so it works where the public `/api/docs` is turned off.
 */
@ApiExcludeController()
@JwtOnly()
@RequireUserLevels(EUserLevels.ADMIN)
@RequireFeatures(ESubscriptionFeatures.API_KEYS)
@Controller("api-reference")
export class ApiReferenceController {
  @Get()
  @SkipEncryption()
  page(@Req() req: Request, @Res() res: Response): void {
    sendApiKeyReference(req, res);
  }
}
