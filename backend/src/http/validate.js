import { AppError } from "./errors.js";

// Checks req.body against a zod schema. On success, req.body is replaced by
// the cleaned value (trimmed strings, unknown fields removed); on failure the
// client gets 422 VALIDATION_ERROR with one message per invalid field.
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const fields = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      throw AppError.badRequest("Some fields are invalid", { fields });
    }
    req.body = result.data;
    next();
  };
}
