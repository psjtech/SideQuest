import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../api.js";
import { MissionActions } from "../components/MissionActions.jsx";
import { modeLabel, statusLabel } from "../missionLabels.js";

// Missions I created, in every state, with their actions.
export function MyMissionsPage() {
  const [missions, setMissions] = useState(null);
  const [error, setError] = useState(null);

  const load = () => api("/me/missions").then((d) => setMissions(d.missions)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  return (
    <section className="stack">
      <div className="row between">
        <h1>My missions</h1>
        <Link className="button" to="/missions/new">New mission</Link>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {missions?.length === 0 && <p className="muted">You have not created any missions yet.</p>}
      {missions && missions.length > 0 && (
        <div className="card">
          <table>
            <thead>
              <tr><th>Title</th><th>Mode</th><th>Status</th><th>Objectives</th><th>Accepted</th><th></th></tr>
            </thead>
            <tbody>
              {missions.map((m) => (
                <tr key={m.id}>
                  <td><Link to={`/missions/${m.id}`}>{m.title}</Link><br /><small className="muted">{m.category_name}</small></td>
                  <td>{modeLabel[m.mode]}</td>
                  <td>{statusLabel[m.status]}{m.acceptance_count > 0 && m.status !== "withdrawn" && <><br /><small className="muted">locked</small></>}</td>
                  <td>{m.objective_count}</td>
                  <td>{m.acceptance_count}</td>
                  <td><MissionActions mission={m} onChange={load} onError={setError} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
