import { useEffect, useState } from "react";
import { api } from "../api.js";

export function HomePage() {
  const [health, setHealth] = useState(null);
  useEffect(() => {
    api("/health").then(setHealth).catch(() => setHealth({ status: "down" }));
  }, []);

  return (
    <section>
      <h1>SideQuest</h1>
      <p>Create missions, accept them and complete their objectives in the real world.</p>
      <div className="card">
        <h2>System status</h2>
        <p>Server: <b>{health ? health.status : "…"}</b></p>
        <p>Database: <b>{health?.database ?? "…"}</b></p>
        {health?.server_now && <p className="muted">Server time (UTC): {health.server_now}</p>}
      </div>
    </section>
  );
}
