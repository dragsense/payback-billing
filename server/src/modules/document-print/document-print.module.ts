import { Module } from "@nestjs/common";
import { CompaniesModule } from "../companies";
import { DocumentPrintService } from "./document-print.service";

@Module({
  imports: [CompaniesModule],
  providers: [DocumentPrintService],
  exports: [DocumentPrintService],
})
export class DocumentPrintModule {}
