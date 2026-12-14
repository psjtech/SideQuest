import { Link } from "react-router";
import { availabilityLabel, modeLabel } from "../missionLabels.js";

// One mission in the Explore list.
export function MissionCard({ mission }) {
  return (
    <article className="card mission-card">
      <p className="tags">
        <span className="tag">{mission.category.name}</span>
        <span className={`tag ${mission.mode}`}>{modeLabel[mission.mode]}</span>
        {mission.availability !== "available" && (
          <span className={`tag status-${mission.availability}`}>{availabilityLabel[mission.availability]}</span>
        )}
      </p>
      <h2><Link to={`/missions/${mission.id}`}>{mission.title}</Link></h2>
      <p className="clamp">{mission.presentation}</p>
      <p className="muted small-text">
        {mission.objective_count} objective{mission.objective_count === 1 ? "" : "s"}
        {mission.duration_minutes && ` · ${mission.duration_minutes} min`}
        {mission.location && " · 📍 on the map"}
        {" · by "}{mission.creator.display_name || mission.creator.username}
      </p>
    </article>
  );
}
