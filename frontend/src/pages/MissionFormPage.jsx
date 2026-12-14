import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { api } from "../api.js";
import { proofLabel } from "../missionLabels.js";

// Create (/missions/new) or edit (/missions/:id/edit) a mission (R02.1, R02.3).
// Inputs hold text; toPayload() turns them into the numbers/nulls the API expects.

const emptyObjective = { description: "", proof_requirement: "none" };
const emptyMission = {
  title: "", presentation: "", category_id: "", mode: "standard", duration_minutes: "",
  latitude: "", longitude: "", min_completed_missions: "0", min_account_age_days: "0",
  conditions_note: "", objectives: [{ ...emptyObjective }],
};

const numberOrNull = (text) => (text.trim() === "" ? null : Number(text));

function toPayload(v) {
  return {
    title: v.title,
    presentation: v.presentation,
    category_id: v.category_id,
    mode: v.mode,
    duration_minutes: v.mode === "secret_timed" ? numberOrNull(v.duration_minutes) : null,
    latitude: numberOrNull(v.latitude),
    longitude: numberOrNull(v.longitude),
    min_completed_missions: numberOrNull(v.min_completed_missions) ?? 0,
    min_account_age_days: numberOrNull(v.min_account_age_days) ?? 0,
    conditions_note: v.conditions_note,
    objectives: v.objectives.map((o) => ({ description: o.description, proof_requirement: o.proof_requirement })),
  };
}

function fromMission(m) {
  const text = (n) => (n === null || n === undefined ? "" : String(n));
  return {
    title: m.title, presentation: m.presentation, category_id: m.category.id, mode: m.mode,
    duration_minutes: text(m.duration_minutes),
    latitude: text(m.location?.latitude), longitude: text(m.location?.longitude),
    min_completed_missions: text(m.conditions.min_completed_missions),
    min_account_age_days: text(m.conditions.min_account_age_days),
    conditions_note: m.conditions.note,
    objectives: m.objectives.map((o) => ({ description: o.description, proof_requirement: o.proof_requirement })),
  };
}

export function MissionFormPage() {
  const { id } = useParams(); // undefined when creating
  const navigate = useNavigate();
  const [values, setValues] = useState(id ? null : emptyMission);
  const [categories, setCategories] = useState([]);
  const [errors, setErrors] = useState([]);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/categories").then((d) => setCategories(d.categories));
    if (id) {
      api(`/missions/${id}`)
        .then((d) => {
          if (d.mission.is_owner) setValues(fromMission(d.mission));
          else setMessage("Only the creator can edit this mission.");
        })
        .catch((e) => setMessage(e.message));
    }
  }, [id]);

  if (!values) return message ? <p className="error">{message}</p> : <p className="muted">Loading…</p>;

  const set = (name, value) => setValues({ ...values, [name]: value });
  const setObjective = (index, name, value) =>
    set("objectives", values.objectives.map((o, i) => (i === index ? { ...o, [name]: value } : o)));
  const moveObjective = (index, step) => {
    const list = [...values.objectives];
    [list[index], list[index + step]] = [list[index + step], list[index]];
    set("objectives", list);
  };
  const errorsFor = (field) => errors.filter((e) => e.field === field).map((e) => (
    <small key={e.message} className="error">{e.message}</small>
  ));
  const invalid = (field) => errors.some((e) => e.field === field);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setErrors([]);
    setMessage(null);
    try {
      const body = toPayload(values);
      const data = id
        ? await api(`/missions/${id}`, { method: "PATCH", body })
        : await api("/missions", { method: "POST", body });
      navigate(`/missions/${data.mission.id}`);
    } catch (e) {
      setErrors(e.fields);
      setMessage(e.fields.length ? "Please correct the highlighted fields." : e.message);
    } finally {
      setBusy(false);
    }
  }

  const input = (name, props = {}) => (
    <input name={name} value={values[name]} aria-invalid={invalid(name)}
      onChange={(e) => set(name, e.target.value)} {...props} />
  );

  return (
    <form className="card form-wide" onSubmit={submit} noValidate>
      <h1>{id ? "Edit mission" : "New mission"}</h1>
      {!id && <p className="muted">It is saved as a draft. Only you can see it until you publish it.</p>}

      <label className="field"><span>Title</span>{input("title", { maxLength: 80 })}
        <small className="muted">3–80 characters</small>{errorsFor("title")}</label>

      <label className="field"><span>Presentation</span>
        <textarea name="presentation" rows={4} maxLength={600} value={values.presentation} aria-invalid={invalid("presentation")}
          onChange={(e) => set("presentation", e.target.value)} />
        <small className="muted">20–600 characters · {values.presentation.length}/600 · public, even for secret missions</small>
        {errorsFor("presentation")}</label>

      <label className="field"><span>Category</span>
        <select name="category_id" value={values.category_id} aria-invalid={invalid("category_id")}
          onChange={(e) => set("category_id", e.target.value)}>
          <option value="">Choose…</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>{errorsFor("category_id")}</label>

      <fieldset className="field">
        <legend>Mode</legend>
        <label className="choice"><input type="radio" name="mode" checked={values.mode === "standard"}
          onChange={() => set("mode", "standard")} /> Standard: objectives visible to everyone, no time limit</label>
        <label className="choice"><input type="radio" name="mode" checked={values.mode === "secret_timed"}
          onChange={() => set("mode", "secret_timed")} /> Secret timed: objectives hidden, revealed one by one after acceptance, with a countdown</label>
      </fieldset>

      {values.mode === "secret_timed" && (
        <label className="field"><span>Duration (minutes)</span>
          {input("duration_minutes", { type: "number", min: 5, max: 1440, inputMode: "numeric" })}
          <small className="muted">5–1440 minutes (24 hours). Cannot be paused.</small>{errorsFor("duration_minutes")}</label>
      )}
      {values.mode === "standard" && errorsFor("duration_minutes")}

      <div className="grid2">
        <label className="field"><span>Latitude (optional)</span>{input("latitude", { type: "number", step: "any", placeholder: "40.8518" })}{errorsFor("latitude")}</label>
        <label className="field"><span>Longitude (optional)</span>{input("longitude", { type: "number", step: "any", placeholder: "14.2681" })}{errorsFor("longitude")}</label>
      </div>

      <h2>Participation conditions</h2>
      <div className="grid2">
        <label className="field"><span>Minimum completed missions</span>{input("min_completed_missions", { type: "number", min: 0 })}{errorsFor("min_completed_missions")}</label>
        <label className="field"><span>Minimum account age (days)</span>{input("min_account_age_days", { type: "number", min: 0 })}{errorsFor("min_account_age_days")}</label>
      </div>
      <label className="field"><span>Note participants must acknowledge (optional)</span>
        <textarea name="conditions_note" rows={2} maxLength={300} value={values.conditions_note}
          onChange={(e) => set("conditions_note", e.target.value)} />{errorsFor("conditions_note")}</label>

      <h2>Objectives ({values.objectives.length}/10)</h2>
      {values.mode === "secret_timed" && <p className="muted">The order matters: participants unlock them one at a time, top to bottom.</p>}
      {errorsFor("objectives")}
      <ol className="objective-editor">
        {values.objectives.map((o, i) => (
          <li key={i} className="card inner">
            <label className="field"><span>Description</span>
              <textarea rows={2} maxLength={300} value={o.description} aria-invalid={invalid(`objectives.${i}.description`)}
                onChange={(e) => setObjective(i, "description", e.target.value)} />
              {errorsFor(`objectives.${i}.description`)}</label>
            <div className="row">
              <label className="field inline"><span>Proof</span>
                <select value={o.proof_requirement} onChange={(e) => setObjective(i, "proof_requirement", e.target.value)}>
                  {Object.entries(proofLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select></label>
              <div className="actions">
                <button type="button" className="secondary small" disabled={i === 0} onClick={() => moveObjective(i, -1)} aria-label="Move up">↑</button>
                <button type="button" className="secondary small" disabled={i === values.objectives.length - 1} onClick={() => moveObjective(i, 1)} aria-label="Move down">↓</button>
                <button type="button" className="danger small" disabled={values.objectives.length === 1}
                  onClick={() => set("objectives", values.objectives.filter((_, j) => j !== i))}>Remove</button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="secondary" disabled={values.objectives.length >= 10}
        onClick={() => set("objectives", [...values.objectives, { ...emptyObjective }])}>+ Add objective</button>

      {message && <p className="error" role="alert">{message}</p>}
      <div className="row form-end">
        <button disabled={busy}>{busy ? "Saving…" : id ? "Save changes" : "Save draft"}</button>
      </div>
    </form>
  );
}
