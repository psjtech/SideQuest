import express from "express";
import { healthRouter } from "./routes/health.js";
import { errorHandler, notFoundHandler } from "./http/errors.js";

// Builds the Express app without starting it, so tests can use it directly.
export function createApp() {
  const app = express();

  app.disable("x-powered-by");              // don't advertise the framework
  app.use(express.json({ limit: "100kb" })); // parse JSON bodies, with a size limit

  app.get("/", (req, res) => res.json({ name: "SideQuest API", docs: "/api/docs" }));
  app.use("/api/health", healthRouter);

  // These two must come last: unknown routes, then the error formatter.
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
