import { useSyncExternalStore } from "react";
import { apiLog } from "../api.js";

// Shows each request the page sent and what the backend answered, newest
// first, so the backend can be checked from the browser.
export function ApiPanel() {
  const entries = useSyncExternalStore(apiLog.subscribe, apiLog.get);
  return (
    <aside className="api-panel" aria-label="API requests">
      <div className="api-head">
        <strong>API requests</strong>
        <button className="link" onClick={apiLog.clear}>Clear</button>
      </div>
      {entries.length === 0 && <p className="muted">No requests yet.</p>}
      {entries.map((e) => (
        <details key={e.id} open={e === entries[0]}>
          <summary>
            <span className={`status s${String(e.status)[0]}`}>{e.status}</span>
            <code>{e.method} {e.url}</code>
            <span className="muted">{e.ms} ms</span>
          </summary>
          {e.request && (
            <>
              <h4>Sent</h4>
              <pre>{JSON.stringify(e.request, null, 2)}</pre>
            </>
          )}
          <h4>Received</h4>
          <pre>{e.response ? JSON.stringify(e.response, null, 2) : "(empty)"}</pre>
        </details>
      ))}
    </aside>
  );
}
