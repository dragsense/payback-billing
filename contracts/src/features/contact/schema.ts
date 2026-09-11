import { z } from "zod";

/** `POST /contact` — public website lead form (Payback `CreateContactDto`). */
export const createContactSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().max(100).optional().default(""),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(50).optional().default(""),
  businessName: z.string().trim().max(255).optional().default(""),
  plan: z.string().trim().max(100).optional().default(""),
  message: z.string().trim().max(5000).optional().default(""),
});
