import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { api } from "../api.js";
import { MissionSummary } from "../components/MissionSummary.jsx";
import { MissionActions } from "../components/MissionActions.jsx";
import { statusLabel } from "../missionLabels.js";

// One mission. The server decides what we get: the creator receives the full
// mission (is_owner), everyone else the public summary.
export function MissionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [mission, setMission] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api(`/missions/${id}`).then((d) => setMission(d.mission)).catch((e) => setError(e.message));
  }, [id]);

  if (!mission) return error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>;
  return (
    <div className="stack">
      {mission.is_owner && (
        <div className="card owner-bar">
          <p>
            <b>You created this mission.</b> Status: {statusLabel[mission.status]} · accepted {mission.acceptance_count} times
            {mission.locked && mission.status !== "withdrawn" && " · locked: it can no longer be edited"}
          </p>
          <MissionActions mission={mission} onError={setError}
            onChange={(m) => (m ? setMission({ ...m }) : navigate("/my/missions"))} />
          {error && <p className="error" role="alert">{error}</p>}
          {mission.mode === "secret_timed" && (
            <p className="muted">You see the secret objectives because you are the creator. Use Preview to see what others see.</p>
          )}
        </div>
      )}
      <MissionSummary mission={mission} />
    </div>
  );
}
