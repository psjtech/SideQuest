import express from "express";
import swaggerUi from "swagger-ui-express";
import { openapi } from "./http/openapi.js";
import { healthRouter } from "./routes/health.js";
import { authRouter } from "./routes/auth.js";
import { meRouter } from "./routes/me.js";
import { usersRouter } from "./routes/users.js";
import { categoriesRouter } from "./routes/categories.js";
import { adminRouter } from "./routes/admin.js";
import { missionsRouter } from "./routes/missions.js";
import { sessionMiddleware } from "./http/session.js";
import { errorHandler, notFoundHandler } from "./http/errors.js";

// Builds the Express app without starting it, so tests can use it directly.
export function createApp() {
  const app = express();

  app.disable("x-powered-by");              // don't advertise the framework
  app.use(express.json({ limit: "100kb" })); // parse JSON bodies, with a size limit

  app.get("/", (req, res) => res.json({ name: "SideQuest API", docs: "/api/docs" }));
  app.use(sessionMiddleware);                // loads req.session from the cookie

  // API documentation (OpenAPI): interactive page and raw JSON.
  app.get("/api/openapi.json", (req, res) => res.json(openapi));
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: "SideQuest API" }));

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/me", meRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/categories", categoriesRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/missions", missionsRouter);

  // These two must come last: unknown routes, then the error formatter.
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
