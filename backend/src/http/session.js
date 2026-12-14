import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "../db/pool.js";
import { config } from "../config.js";

const PgStore = connectPgSimple(session);

// R01.3: server-side sessions. The browser only holds a random session id in
// a cookie; the session data lives in the `session` table, so logout (and
// later, deactivation) can delete it on the server (NFR-6).
export const sessionMiddleware = session({
  name: "sq.sid",
  secret: config.sessionSecret,           // signs the cookie so it can't be forged
  // Expired sessions are deleted every 15 minutes (not during tests, where
  // the timer would keep the test process alive).
  store: new PgStore({
    pool,
    tableName: "session",
    pruneSessionInterval: process.env.NODE_ENV === "test" ? false : 15 * 60,
  }),
  resave: false,                          // don't rewrite unchanged sessions
  saveUninitialized: false,               // no cookie until someone logs in
  cookie: {
    httpOnly: true,                       // JavaScript in the page cannot read it (XSS)
    sameSite: "lax",                      // not sent on cross-site POSTs (CSRF)
    secure: config.cookieSecure,          // HTTPS only, when deployed behind HTTPS
    maxAge: 7 * 24 * 60 * 60 * 1000,      // 7 days
  },
});
