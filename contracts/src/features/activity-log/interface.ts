import type { z } from "zod";
import type { activityLogMetadataSchema, activityLogSchema } from "./schema";

export type IActivityLog = z.infer<typeof activityLogSchema>;

export type IActivityLogMetadata = z.infer<typeof activityLogMetadataSchema>;
