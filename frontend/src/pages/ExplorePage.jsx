import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import { MissionCard } from "../components/MissionCard.jsx";

// R03.1–R03.3: browse, search and filter published missions.
// The filters live in the URL (?q=…&mode=…), so a filtered list can be
// bookmarked or shared, and the browser's Back button works.
export function ExplorePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState(params.get("q") ?? "");

  useEffect(() => {
    api("/categories").then((d) => setCategories(d.categories));
  }, []);

  useEffect(() => {
    setError(null);
    api(`/missions?${params.toString()}`).then(setResult).catch((e) => setError(e.message));
  }, [params, user]);

  // Changing a filter goes back to page 1.
  function setFilter(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
    setParams(next);
  }

  const page = Number(params.get("page") ?? 1);
  return (
    <section className="stack">
      <div className="row between">
        <h1>Explore missions</h1>
        <Link className="button secondary" to="/map">🗺 Map</Link>
      </div>

      <form className="card filters" role="search" onSubmit={(e) => { e.preventDefault(); setFilter("q", search.trim()); }}>
        <div className="row">
          <input placeholder="Search titles and presentations" value={search}
            onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
          <button>Search</button>
        </div>
        <div className="row">
          <label>Category{" "}
            <select value={params.get("category") ?? ""} onChange={(e) => setFilter("category", e.target.value)}>
              <option value="">All</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Mode{" "}
            <select value={params.get("mode") ?? ""} onChange={(e) => setFilter("mode", e.target.value)}>
              <option value="">All</option>
              <option value="standard">Standard</option>
              <option value="secret_timed">Secret timed</option>
            </select>
          </label>
          <label>Status{" "}
            <select value={params.get("status") ?? ""} onChange={(e) => setFilter("status", e.target.value)}>
              <option value="">All open</option>
              <option value="available">Available</option>
              {user && <option value="active">Already active</option>}
              {user && <option value="completed">Completed</option>}
              <option value="withdrawn">Withdrawn</option>
            </select>
          </label>
          {params.size > 0 && (
            <button type="button" className="link" onClick={() => { setSearch(""); setParams({}); }}>Clear filters</button>
          )}
        </div>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
      {result && (
        <>
          <p className="muted">{result.total} mission{result.total === 1 ? "" : "s"} found</p>
          <div className="mission-grid">
            {result.missions.map((m) => <MissionCard key={m.id} mission={m} />)}
          </div>
          {result.total_pages > 1 && (
            <nav className="row pager" aria-label="Pages">
              <button className="secondary small" disabled={page <= 1} onClick={() => setFilter("page", String(page - 1))}>← Previous</button>
              <span>Page {page} of {result.total_pages}</span>
              <button className="secondary small" disabled={page >= result.total_pages} onClick={() => setFilter("page", String(page + 1))}>Next →</button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
