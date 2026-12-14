import { createApp } from "./app.js";
import { config } from "./config.js";
import { migrate } from "./db/migrate.js";

// Entry point: bring the database schema up to date, then start listening.
await migrate();

createApp().listen(config.port, () => {
  console.log(`SideQuest API listening on port ${config.port}`);
});
