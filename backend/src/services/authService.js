import { AppError } from "../http/errors.js";
import { userRepository } from "../repositories/userRepository.js";
import { hashPassword, verifyPassword, verifyDummy } from "../auth/passwords.js";

// R01.3: every failure gets the same answer, so an attacker cannot learn
// whether a username exists, the password was wrong, or the account is locked.
const invalidCredentials = () =>
  new AppError(401, "INVALID_CREDENTIALS", "Login failed. Check your details or try again later.");

export const authService = {
  // R01.1 + R01.2
  async register({ username, email, password }) {
    const passwordHash = await hashPassword(password);
    try {
      return await userRepository.create({ username, email, passwordHash });
    } catch (error) {
      // 23505 = PostgreSQL "unique violation": the database is the final
      // judge of uniqueness, even if two people register at the same moment.
      if (error.code === "23505" && error.constraint === "app_user_username_unique") {
        throw AppError.conflict("USERNAME_TAKEN", "This username is already taken");
      }
      if (error.code === "23505" && error.constraint === "app_user_email_unique") {
        throw AppError.conflict("EMAIL_TAKEN", "This email is already registered");
      }
      throw error;
    }
  },

  // R01.3 (+ R01.5: deactivated users cannot log in)
  async login({ login, password }) {
    const user = await userRepository.findByLogin(login);
    if (!user) {
      await verifyDummy(password);
      throw invalidCredentials();
    }
    if (await userRepository.isLocked(user.id)) {
      // Still spend the time of a password check, so a locked account
      // answers as slowly as a wrong password and the timing reveals nothing.
      await verifyDummy(password);
      throw invalidCredentials();
    }
    if (!(await verifyPassword(user.password_hash, password))) {
      await userRepository.recordLoginFailure(user.id);
      throw invalidCredentials();
    }
    if (!user.active) {
      throw new AppError(403, "ACCOUNT_DEACTIVATED", "This account has been deactivated");
    }
    await userRepository.clearLoginFailures(user.id);
    return user;
  },
};

// What a user may see about their own account: never the password hash.
export function toOwnProfile(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    display_name: user.display_name,
    bio: user.bio,
    preferred_area: user.preferred_area,
    created_at: user.created_at,
  };
}
