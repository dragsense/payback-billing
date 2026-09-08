import type { z } from "zod";
import type { companyInformationSchema } from "./schema.js";

export interface ICompanyInformation
  extends z.infer<typeof companyInformationSchema> {}
