import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the page runs on http://localhost:5173 and the API on 5001.
// The proxy forwards every /api request to the backend, so for the browser
// page and API share one origin: the session cookie just works, and no CORS
// setup is needed.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": process.env.API_URL ?? "http://localhost:5001" },
  },
});
