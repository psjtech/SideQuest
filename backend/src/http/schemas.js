import { z } from "zod";
import { AppError } from "./errors.js";

// Validation rules shared by several routes.

// R01.1 password rule, used by registration and password change (R01.8).
export const passwordSchema = z.string()
  .min(10, "At least 10 characters")
  .max(128, "At most 128 characters")
  .regex(/[a-z]/, "Needs a lowercase letter")
  .regex(/[A-Z]/, "Needs an uppercase letter")
  .regex(/[0-9]/, "Needs a digit")
  .regex(/[^A-Za-z0-9]/, "Needs a symbol");

// A UUID in the URL. A malformed id cannot exist, so it is answered with 404.
export const uuidSchema = z.uuid();

// Reads an id from the URL; anything that is not a UUID → 404.
export function parseId(value) {
  const result = uuidSchema.safeParse(value);
  if (!result.success) throw AppError.notFound();
  return result.data;
}
