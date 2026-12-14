// Reads all settings from environment variables, in one place.
// Secrets (database password, session secret) never live in the code (NFR-1).

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name} (see .env.example)`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 5001),
  databaseUrl: required("DATABASE_URL"),
  sessionSecret: required("SESSION_SECRET"),
  isProduction: process.env.NODE_ENV === "production",
  // Send the session cookie over HTTPS only. Must be false on plain http://localhost.
  cookieSecure: process.env.COOKIE_SECURE === "true",
};
