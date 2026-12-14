import { AppError } from "./errors.js";
import { userRepository } from "../repositories/userRepository.js";

// Finds the logged-in user from the session, or null. The user is reloaded
// from the database on every request, so a deactivated account loses access
// immediately even if its session still exists (R01.5).
async function currentUser(req) {
  const userId = req.session?.userId;
  const user = userId ? await userRepository.findById(userId) : null;
  return user?.active ? user : null;
}

// Protects a route: only logged-in, active users pass (401 otherwise).
export async function requireAuth(req, res, next) {
  req.user = await currentUser(req);
  if (!req.user) throw AppError.unauthenticated();
  next();
}

// For public routes whose answer depends on who is asking (e.g. a creator
// sees their own draft). req.user is null for visitors.
export async function optionalAuth(req, res, next) {
  req.user = await currentUser(req);
  next();
}
