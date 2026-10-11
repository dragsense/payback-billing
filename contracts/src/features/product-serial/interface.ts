import type { z } from "zod";
import type { productSerialSchema } from "./schema";

export interface IProductSerial extends z.infer<typeof productSerialSchema> {}
