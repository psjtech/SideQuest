// R01.5: the administrator is created by this script, never by public
// registration. Running it again resets the admin's password and re-activates
// the account, so it is safe to repeat.
//   npm run seed:admin                                   (local)
//   docker compose exec backend node src/db/seed-admin.js (Docker)
// Override the defaults with ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD.
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";
import { hashPassword } from "../auth/passwords.js";

const username = process.env.ADMIN_USERNAME ?? "admin";
const email = process.env.ADMIN_EMAIL ?? "admin@sidequest.local";
const password = process.env.ADMIN_PASSWORD ?? "Admin-pass1";

export async function seedAdmin() {
  const passwordHash = await hashPassword(password);
  const { rows } = await pool.query(
    `UPDATE app_user SET role = 'ADMIN', active = true, password_hash = $2
     WHERE lower(username) = lower($1) RETURNING id`,
    [username, passwordHash],
  );
  if (rows.length === 0) {
    await pool.query(
      `INSERT INTO app_user (username, email, password_hash, role, display_name)
       VALUES ($1, $2, $3, 'ADMIN', 'Administrator')`,
      [username, email, passwordHash],
    );
  }
  console.log(`Administrator "${username}" is ready.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seedAdmin()
    .then(() => pool.end())
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
