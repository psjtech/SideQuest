import { Link } from "react-router";
import { useAuth } from "../auth.jsx";
import { useForm } from "../useForm.js";
import { FormField } from "../components/FormField.jsx";
import { FormMessage } from "../components/FormMessage.jsx";

// R01.3: log in with username or email.
export function LoginPage() {
  const { login } = useAuth();
  const form = useForm({ login: "", password: "" });

  return (
    <form className="card narrow" noValidate onSubmit={(e) => { e.preventDefault(); form.submit(login); }}>
      <h1>Log in</h1>
      <FormField label="Username or email" name="login" form={form} autoComplete="username" />
      <FormField label="Password" name="password" type="password" form={form} autoComplete="current-password" />
      <FormMessage message={form.message} />
      <button disabled={form.busy}>{form.busy ? "Logging in…" : "Log in"}</button>
      <p className="muted">No account? <Link to="/register">Register</Link></p>
    </form>
  );
}
