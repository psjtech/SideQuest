import { Link } from "react-router";
import { api } from "../api.js";

// The creator's buttons for one mission. Each button appears only when the
// action is possible, but the server checks the rules again anyway (R02.2).
// onChange(mission | null) is called after a successful action.
export function MissionActions({ mission, onChange, onError }) {
  async function act(action, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    try {
      onError?.(null);
      onChange(await action());
    } catch (e) {
      onError?.(e.message);
    }
  }
  // Same rule as the server (R02.3): not withdrawn, and nobody has accepted it yet.
  const editable = mission.status !== "withdrawn" && mission.acceptance_count === 0;

  return (
    <div className="actions">
      <Link className="button secondary small" to={`/missions/${mission.id}`}>View</Link>
      <Link className="button secondary small" to={`/missions/${mission.id}/preview`}>Preview</Link>
      {editable && <Link className="button secondary small" to={`/missions/${mission.id}/edit`}>Edit</Link>}
      {mission.status === "draft" && (
        <>
          <button className="small" onClick={() => act(async () => (await api(`/missions/${mission.id}/publish`, { method: "POST" })).mission)}>
            Publish
          </button>
          <button className="danger small" onClick={() => act(async () => {
            await api(`/missions/${mission.id}`, { method: "DELETE" });
            return null;
          }, `Delete the draft "${mission.title}"? This cannot be undone.`)}>
            Delete
          </button>
        </>
      )}
      {mission.status === "published" && (
        <button className="danger small" onClick={() => act(
          async () => (await api(`/missions/${mission.id}/withdraw`, { method: "POST" })).mission,
          `Withdraw "${mission.title}"? Nobody new can accept it, and this cannot be undone. People already playing can finish.`,
        )}>
          Withdraw
        </button>
      )}
    </div>
  );
}
