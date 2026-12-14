import { AppError } from "../http/errors.js";
import { userRepository } from "../repositories/userRepository.js";
import { sessionRepository } from "../repositories/sessionRepository.js";
import { categoryRepository } from "../repositories/categoryRepository.js";
import { hashPassword, verifyPassword } from "../auth/passwords.js";

const categoryExists = () => AppError.conflict("CATEGORY_EXISTS", "A category with this name already exists");

export const accountService = {
  // R01.8: the current password proves it is really the owner (not someone
  // using a computer left logged in). Afterwards, every OTHER session of the
  // user is ended, in case the password was changed because it leaked.
  async changePassword(user, currentSid, { current_password, new_password }) {
    if (!(await verifyPassword(user.password_hash, current_password))) {
      throw AppError.badRequest("Some fields are invalid", {
        fields: [{ field: "current_password", message: "Current password is incorrect" }],
      });
    }
    await userRepository.updatePassword(user.id, await hashPassword(new_password));
    await sessionRepository.deleteForUser(user.id, currentSid);
  },

  // R01.5: activate or deactivate an account. Deactivation ends all its sessions.
  async setUserActive(admin, userId, active) {
    if (admin.id === userId && !active) {
      throw AppError.conflict("CANNOT_DEACTIVATE_SELF", "You cannot deactivate your own account");
    }
    const user = await userRepository.setActive(userId, active);
    if (!user) throw AppError.notFound("User not found");
    if (!active) await sessionRepository.deleteForUser(userId);
    return user;
  },

  // R01.6
  async createCategory(name) {
    try {
      return await categoryRepository.create(name);
    } catch (error) {
      if (error.code === "23505") throw categoryExists();
      throw error;
    }
  },

  async updateCategory(id, changes) {
    try {
      const category = await categoryRepository.update(id, changes);
      if (!category) throw AppError.notFound("Category not found");
      return category;
    } catch (error) {
      if (error.code === "23505") throw categoryExists();
      throw error;
    }
  },
};

// What an administrator sees about a user (never the password hash).
export function toAdminView(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    display_name: user.display_name,
    role: user.role,
    active: user.active,
    created_at: user.created_at,
  };
}
