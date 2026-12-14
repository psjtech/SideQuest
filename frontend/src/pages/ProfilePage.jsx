import { Link } from "react-router";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import { useForm } from "../useForm.js";
import { FormField } from "../components/FormField.jsx";
import { FormMessage } from "../components/FormMessage.jsx";

// R01.4 (edit own profile) and R01.8 (change password).
export function ProfilePage() {
  const { user, setUser } = useAuth();
  const profile = useForm({
    display_name: user.display_name,
    bio: user.bio,
    preferred_area: user.preferred_area,
  });
  const password = useForm({ current_password: "", new_password: "" });

  async function saveProfile(values) {
    const data = await api("/me", { method: "PATCH", body: values });
    setUser(data.user);
  }

  async function changePassword(values) {
    await api("/me/password", { method: "POST", body: values });
    password.setValues({ current_password: "", new_password: "" });
  }

  return (
    <div className="stack">
      <section className="card narrow">
        <h1>My profile</h1>
        <dl className="details">
          <div><dt>Username</dt><dd>{user.username}</dd></div>
          <div><dt>Email (private)</dt><dd>{user.email}</dd></div>
          <div><dt>Role</dt><dd>{user.role}</dd></div>
          <div><dt>Member since</dt><dd>{new Date(user.created_at).toLocaleDateString()}</dd></div>
        </dl>
        <p className="muted">
          Others see only your username, display name and bio: <Link to={`/users/${user.username}`}>view public profile</Link>
        </p>
      </section>

      <form className="card narrow" noValidate
        onSubmit={(e) => { e.preventDefault(); profile.submit(saveProfile, "Profile saved."); }}>
        <h2>Edit profile</h2>
        <FormField label="Display name" name="display_name" form={profile} maxLength={50} hint="Public, up to 50 characters" />
        <FormField label="Bio" name="bio" form={profile} multiline maxLength={300} hint="Public, up to 300 characters" />
        <FormField label="Preferred area" name="preferred_area" form={profile} maxLength={80}
          hint="Private, up to 80 characters (e.g. Napoli centro)" />
        <FormMessage message={profile.message} />
        <button disabled={profile.busy}>Save profile</button>
      </form>

      <form className="card narrow" noValidate
        onSubmit={(e) => { e.preventDefault(); password.submit(changePassword, "Password changed. Other devices were logged out."); }}>
        <h2>Change password</h2>
        <FormField label="Current password" name="current_password" type="password" form={password}
          autoComplete="current-password" />
        <FormField label="New password" name="new_password" type="password" form={password}
          autoComplete="new-password" hint="At least 10 characters, with upper and lower case, a digit and a symbol" />
        <FormMessage message={password.message} />
        <button disabled={password.busy}>Change password</button>
      </form>
    </div>
  );
}
