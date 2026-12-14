import { Link } from "react-router";
import { useAuth } from "../auth.jsx";
import { useForm } from "../useForm.js";
import { FormField } from "../components/FormField.jsx";
import { FormMessage } from "../components/FormMessage.jsx";

// R01.1. The server checks every rule; the hints only help the user.
export function RegisterPage() {
  const { register } = useAuth();
  const form = useForm({ username: "", email: "", password: "" });

  return (
    <form className="card narrow" noValidate onSubmit={(e) => { e.preventDefault(); form.submit(register); }}>
      <h1>Create an account</h1>
      <FormField label="Username" name="username" form={form} autoComplete="username"
        hint="3–20 letters, digits or underscores" />
      <FormField label="Email" name="email" type="email" form={form} autoComplete="email" />
      <FormField label="Password" name="password" type="password" form={form} autoComplete="new-password"
        hint="At least 10 characters, with upper and lower case, a digit and a symbol" />
      <FormMessage message={form.message} />
      <button disabled={form.busy}>{form.busy ? "Creating…" : "Register"}</button>
      <p className="muted">Already registered? <Link to="/login">Log in</Link></p>
    </form>
  );
}
