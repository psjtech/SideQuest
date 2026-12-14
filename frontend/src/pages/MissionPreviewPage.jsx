import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../api.js";
import { MissionSummary } from "../components/MissionSummary.jsx";

// R02.5: the creator sees exactly the public summary, to check that secret
// objectives stay hidden.
export function MissionPreviewPage() {
  const { id } = useParams();
  const [mission, setMission] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api(`/missions/${id}/preview`).then((d) => setMission(d.mission)).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!mission) return <p className="muted">Loading…</p>;
  return (
    <div className="stack">
      <div className="card owner-bar">
        <p><b>Preview:</b> this is exactly what other people see. <Link to={`/missions/${id}`}>Back to the mission</Link></p>
      </div>
      <MissionSummary mission={mission} />
    </div>
  );
}
