import { Link } from "react-router";
import { availabilityLabel, modeLabel, proofLabel, statusLabel } from "../missionLabels.js";

// Renders a mission as the API returned it. For a secret timed mission the
// public summary has no `objectives` at all, only `objective_count`: the
// hidden text never reaches the browser (R03.4).
export function MissionSummary({ mission }) {
  const c = mission.conditions;
  const conditions = [];
  if (c.min_completed_missions > 0) conditions.push(`At least ${c.min_completed_missions} completed missions.`);
  if (c.min_account_age_days > 0) conditions.push(`Account at least ${c.min_account_age_days} days old.`);
  if (c.note) conditions.push(c.note);

  return (
    <article className="card">
      <p className="tags">
        <span className="tag">{mission.category.name}</span>
        <span className={`tag ${mission.mode}`}>{modeLabel[mission.mode]}</span>
        {mission.status !== "published" && <span className="tag muted-tag">{statusLabel[mission.status]}</span>}
        {mission.availability && mission.availability !== "available" && mission.availability !== "withdrawn" && (
          <span className={`tag status-${mission.availability}`}>{availabilityLabel[mission.availability]}</span>
        )}
      </p>
      <h1>{mission.title}</h1>
      <p className="muted">
        by <Link to={`/users/${mission.creator.username}`}>{mission.creator.display_name || mission.creator.username}</Link>
      </p>
      <p className="presentation">{mission.presentation}</p>

      <dl className="details">
        {mission.duration_minutes && <div><dt>Time limit</dt><dd>{mission.duration_minutes} minutes, starting when you accept</dd></div>}
        <div>
          <dt>Location</dt>
          <dd>{mission.location ? `${mission.location.latitude}, ${mission.location.longitude}` : "Anywhere"}</dd>
        </div>
        <div>
          <dt>Conditions</dt>
          <dd>{conditions.length > 0 ? conditions.join(" ") : "None"}</dd>
        </div>
      </dl>

      <h2>Objectives ({mission.objective_count})</h2>
      {mission.objectives ? (
        <ol className="objectives">
          {mission.objectives.map((o) => (
            <li key={o.position}>
              {o.description} <span className="muted">· {proofLabel[o.proof_requirement]}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="secret">
          🔒 {mission.objective_count} secret objective{mission.objective_count === 1 ? "" : "s"}, revealed one by one after you accept.
        </p>
      )}
    </article>
  );
}
