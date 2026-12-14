import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";

// R01.5 (users) and R01.6 (categories). The server checks the role on every
// request (R01.7); hiding the menu link is only for convenience.
export function AdminPage() {
  return (
    <div className="stack">
      <h1>Administration</h1>
      <UsersSection />
      <CategoriesSection />
    </div>
  );
}

function UsersSection() {
  const { user: me } = useAuth();
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [error, setError] = useState(null);

  async function load(q = query) {
    try {
      setError(null);
      setUsers((await api(`/admin/users?q=${encodeURIComponent(q)}`)).users);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => { load(""); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggle(user) {
    try {
      setError(null);
      const data = await api(`/admin/users/${user.id}`, { method: "PATCH", body: { active: !user.active } });
      setUsers((list) => list.map((u) => (u.id === user.id ? data.user : u)));
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="card">
      <h2>Users</h2>
      <form className="row" onSubmit={(e) => { e.preventDefault(); load(); }}>
        <input placeholder="Search username, email or name" value={query}
          onChange={(e) => setQuery(e.target.value)} aria-label="Search users" />
        <button>Search</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <table>
        <thead>
          <tr><th>Username</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td><Link to={`/users/${u.username}`}>{u.username}</Link></td>
              <td>{u.email}</td>
              <td>{u.role}</td>
              <td>{u.active ? "Active" : <span className="error">Deactivated</span>}</td>
              <td>
                <button className="secondary small" onClick={() => toggle(u)}
                  title={u.id === me.id ? "The server refuses this (409)" : undefined}>
                  {u.active ? "Deactivate" : "Activate"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {users.length === 0 && !error && <p className="muted">No users found.</p>}
    </section>
  );
}

function CategoriesSection() {
  const [categories, setCategories] = useState([]);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState(null); // { id, name }
  const [error, setError] = useState(null);

  async function reload() {
    setCategories((await api("/admin/categories")).categories);
  }
  useEffect(() => {
    reload().catch((e) => setError(e.message));
  }, []);

  // Runs one change (add, rename, (de)activate), then reloads the table.
  // Returns true on success, so the caller can clear its input.
  async function run(action) {
    try {
      setError(null);
      await action();
      await reload();
      return true;
    } catch (e) {
      setError(e.fields?.[0]?.message ?? e.message); // 422: show the field's message
      return false;
    }
  }

  return (
    <section className="card">
      <h2>Categories</h2>
      <p className="muted">Categories cannot be deleted, only deactivated, because missions refer to them.</p>
      <form className="row" onSubmit={async (e) => {
        e.preventDefault();
        if (await run(() => api("/admin/categories", { method: "POST", body: { name: newName } }))) setNewName("");
      }}>
        <input placeholder="New category name" value={newName}
          onChange={(e) => setNewName(e.target.value)} aria-label="New category name" />
        <button>Add</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <table>
        <thead><tr><th>Name</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {categories.map((c) => (
            <tr key={c.id}>
              <td>
                {editing?.id === c.id ? (
                  <form className="row" onSubmit={async (e) => {
                    e.preventDefault();
                    if (await run(() => api(`/admin/categories/${c.id}`, { method: "PATCH", body: { name: editing.name } }))) setEditing(null);
                  }}>
                    <input value={editing.name} aria-label="Category name"
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                    <button className="small">Save</button>
                    <button type="button" className="secondary small" onClick={() => setEditing(null)}>Cancel</button>
                  </form>
                ) : c.name}
              </td>
              <td>{c.active ? "Active" : <span className="muted">Deactivated</span>}</td>
              <td className="actions">
                {editing?.id !== c.id && (
                  <button className="secondary small" onClick={() => setEditing({ id: c.id, name: c.name })}>Rename</button>
                )}
                <button className="secondary small"
                  onClick={() => run(() => api(`/admin/categories/${c.id}`, { method: "PATCH", body: { active: !c.active } }))}>
                  {c.active ? "Deactivate" : "Activate"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
