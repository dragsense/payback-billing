import { Module } from "@nestjs/common";
import { ApiReferenceController } from "./api-reference.controller";

@Module({ controllers: [ApiReferenceController] })
export class DocsModule {}
