import { Body, Controller, HttpCode, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import {
  createContactSchema,
  type IMessageResponse,
  type TCreateContactData,
} from "@payback-billing/contracts";
import { Public } from "../../common/auth";
import { ZodValidationPipe } from "../../common/validation";
import { ContactService } from "./contact.service";

@ApiTags("Contact")
@Controller("contact")
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  /** Public — the marketing website's "get access" form. */
  @Public()
  @Post()
  @HttpCode(200)
  submit(
    @Body(new ZodValidationPipe(createContactSchema)) body: TCreateContactData,
  ): Promise<IMessageResponse> {
    return this.contact.submit(body);
  }
}
