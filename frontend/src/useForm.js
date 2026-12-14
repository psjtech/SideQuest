import { useState } from "react";

// Shared form state: field values, the server's 422 field errors, a general
// error/success message and a busy flag while the request runs.
export function useForm(initialValues) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState([]);
  const [message, setMessage] = useState(null); // { type: "error" | "ok", text }
  const [busy, setBusy] = useState(false);

  const change = (name, value) => setValues((v) => ({ ...v, [name]: value }));

  // Runs `action` (an API call); on failure shows the server's messages.
  async function submit(action, successText) {
    setBusy(true);
    setErrors([]);
    setMessage(null);
    try {
      await action(values);
      if (successText) setMessage({ type: "ok", text: successText });
      return true;
    } catch (error) {
      setErrors(error.fields ?? []);
      if (!error.fields?.length) setMessage({ type: "error", text: error.message });
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { values, setValues, change, errors, message, busy, submit };
}
