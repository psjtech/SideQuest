import { useEffect, useState } from "react";
import { api } from "../api.js";

// Small footer showing whether the server and the database answer.
export function StatusFooter() {
  const [health, setHealth] = useState(null);
  useEffect(() => {
    api("/health").then(setHealth).catch(() => setHealth({ status: "down", database: "unknown" }));
  }, []);
  return (
    <footer className="footer muted">
      SideQuest · server: {health?.status ?? "…"} · database: {health?.database ?? "…"} · <a href="/api/docs" target="_blank" rel="noreferrer">API docs</a>
    </footer>
  );
}
