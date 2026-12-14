import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { api } from "../api.js";

// R01.4: what everyone can see about a user.
export function PublicProfilePage() {
  const { username } = useParams();
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setUser(null);
    setError(null);
    api(`/users/${encodeURIComponent(username)}`)
      .then((data) => setUser(data.user))
      .catch((e) => setError(e.message));
  }, [username]);

  if (error) return <p className="error">{error}</p>;
  if (!user) return <p className="muted">Loading…</p>;
  return (
    <section className="card narrow">
      <h1>{user.display_name || user.username}</h1>
      <p className="muted">@{user.username} · member since {new Date(user.created_at).toLocaleDateString()}</p>
      <p>{user.bio || <span className="muted">No bio yet.</span>}</p>
    </section>
  );
}
