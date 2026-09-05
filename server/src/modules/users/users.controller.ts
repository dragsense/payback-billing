import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  UnauthorizedException,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type {
  IAuthUser,
  IMessageResponse,
  TChangePasswordData,
  TUpdateMeData,
} from "@payback-billing/contracts";
import {
  changePasswordSchema,
  updateMeSchema,
} from "@payback-billing/contracts";
import type { UserEntity } from "../../common/base";
import { CurrentUser, JwtOnly } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { toAuthUser } from "../auth/types";
import { UsersService } from "./users.service";

@ApiTags("Users")
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get("me")
  @JwtOnly()
  getMe(@CurrentUser() user: UserEntity): IAuthUser {
    return toAuthUser(user);
  }

  @Patch("me")
  @JwtOnly()
  async updateMe(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(updateMeSchema)) body: TUpdateMeData,
  ): Promise<IAuthUser> {
    const updated = await this.users.updateMe(user.id, body);
    return toAuthUser(updated);
  }

  @Patch("me/password")
  @JwtOnly()
  async changePassword(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(changePasswordSchema))
    body: TChangePasswordData,
  ): Promise<IMessageResponse> {
    if (body.newPassword !== body.confirmPassword) {
      throw new BadRequestException("Passwords do not match");
    }
    const full = await this.users.findByEmail(user.email, {
      withPassword: true,
    });
    if (!full || !(await full.comparePassword(body.currentPassword))) {
      throw new UnauthorizedException("Current password is incorrect");
    }
    await this.users.changePassword(user.id, body.newPassword);
    return { message: "Password updated" };
  }
}
