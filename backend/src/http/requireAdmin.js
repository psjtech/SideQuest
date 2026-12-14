import { AppError } from "./errors.js";
import { requireAuth } from "./requireAuth.js";

// R01.7: every administrator route checks the role on the server.
// Not logged in → 401 (from requireAuth). Logged in but not an admin → 403.
export const requireAdmin = [
  requireAuth,
  (req, res, next) => {
    if (req.user.role !== "ADMIN") throw AppError.forbidden("Administrators only.");
    next();
  },
];
