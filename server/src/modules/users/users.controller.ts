import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import type {
  IAuthUser,
  IMessageResponse,
  TChangePasswordData,
  TUpdateUserData,
} from "@payback-billing/contracts";
import {
  changePasswordSchema,
  updateUserSchema,
} from "@payback-billing/contracts";
import type { UserEntity } from "../../common/base";
import { CurrentUser } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { toAuthUser } from "../auth/types";
import { UsersService } from "./users.service";

@ApiTags("Users")
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get("me")
  getMe(@CurrentUser() user: UserEntity): IAuthUser {
    return toAuthUser(user);
  }

  @Patch("me")
  async updateMe(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(updateUserSchema)) body: TUpdateUserData,
  ): Promise<IAuthUser> {
    const updated = await this.users.updateUser(user.id, body);
    return toAuthUser(updated);
  }

  @Patch("me/password")
  async changePassword(
    @CurrentUser() user: UserEntity,
    @Body(new ZodValidationPipe(changePasswordSchema))
    body: TChangePasswordData,
  ): Promise<IMessageResponse> {
    if (body.newPassword !== body.confirmPassword) {
      throw new BadRequestException("Passwords do not match");
    }
    await this.users.changePassword(user, body.currentPassword, body.newPassword);
    return { message: "Password updated" };
  }
}
