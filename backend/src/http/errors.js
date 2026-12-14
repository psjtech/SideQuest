import { DomainError } from "../domain/errors.js";

// One error format for the whole API:
//   { "error": { "code": "SOME_CODE", "message": "Readable text" } }
// Services throw an AppError; the errorHandler turns it into the response.

export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details) {
    return new AppError(422, "VALIDATION_ERROR", message, details);
  }
  static unauthenticated(message = "You need to log in.") {
    return new AppError(401, "UNAUTHENTICATED", message);
  }
  static forbidden(message = "You are not allowed to do this.") {
    return new AppError(403, "FORBIDDEN", message);
  }
  static notFound(message = "Not found.") {
    return new AppError(404, "NOT_FOUND", message);
  }
  static conflict(code, message) {
    return new AppError(409, code, message);
  }
}

// For URLs that match no route.
export function notFoundHandler(req, res, next) {
  next(AppError.notFound(`No route for ${req.method} ${req.path}`));
}

// Express recognises an error handler by its four parameters.
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({
      error: { code: error.code, message: error.message, details: error.details },
    });
  }
  // A business rule refused the action in the current state (409 Conflict).
  if (error instanceof DomainError) {
    return res.status(409).json({ error: { code: error.code, message: error.message } });
  }
  // Errors from express.json() while reading the request body. They are the
  // client's fault, so they keep their 4xx status instead of becoming a 500.
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: { code: "BAD_JSON", message: "The request body is not valid JSON." } });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ error: { code: "PAYLOAD_TOO_LARGE", message: "The request body is too large (limit 100 KB)." } });
  }
  // Other body errors (e.g. an unsupported charset): express.json() marks
  // them with a 4xx status and `expose`, meaning the message is safe to show.
  if (error.expose && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: { code: "BAD_REQUEST", message: error.message } });
  }
  // Anything else is a bug: log it on the server, but never send the
  // stack trace to the client (NFR-1).
  console.error(error);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong on the server." } });
}
