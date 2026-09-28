import { z } from "zod";
import { timestampSchema } from "../../common/schema.js";
import { field } from "../../lib/field-meta.js";

/**
 * The personal details that hang off a user account, one row per user.
 *
 * Carried over from Payback's `profiles` table, minus what this product has
 * no use for: the RFID tag, the emergency-contact block and the document
 * attachments were all gym-floor concerns. What is left is the contact and
 * postal detail a billing account actually needs, plus an avatar.
 *
 * Name and email are **not** here — those live on `users` and are edited
 * through the user schemas, so there is exactly one place each field is
 * written.
 */
export const profileSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  phoneNumber: z.string().max(20).nullable(),
  address: z.string().max(255).nullable(),
  city: z.string().max(100).nullable(),
  state: z.string().max(100).nullable(),
  zipCode: z.string().max(20).nullable(),
  country: z.string().max(100).nullable(),
  imageId: z.string().uuid().nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/**
 * The editable fields — the same set whether a user edits their own profile
 * (`PATCH /profiles/me`) or an admin edits someone else's
 * (`PATCH /profiles/user/:userId`). Every field is optional, so a partial
 * patch leaves the rest untouched.
 */
export const updateProfileSchema = z.object({
  phoneNumber: field(z.string().max(20).nullable().optional(), {
    type: "text",
    label: "Phone number",
    order: 1,
  }),
  address: field(z.string().max(255).nullable().optional(), {
    type: "textarea",
    label: "Address",
    order: 2,
  }),
  city: field(z.string().max(100).nullable().optional(), {
    type: "text",
    label: "City",
    order: 3,
  }),
  state: field(z.string().max(100).nullable().optional(), {
    type: "text",
    label: "State",
    order: 4,
  }),
  zipCode: field(z.string().max(20).nullable().optional(), {
    type: "text",
    label: "Zip code",
    order: 5,
  }),
  country: field(z.string().max(100).nullable().optional(), {
    type: "text",
    label: "Country",
    order: 6,
  }),
  imageId: field(z.string().uuid().nullable().optional(), {
    type: "hidden",
    order: 99,
  }),
});

/** Create takes the same fields — the row is made on first write. */
export const createProfileSchema = updateProfileSchema;
