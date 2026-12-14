// A labelled input (or textarea) bound to a useForm() object. Shows the
// server's 422 messages for this field under it.
export function FormField({ label, name, form, type = "text", hint, autoComplete, multiline, maxLength }) {
  const fieldErrors = form.errors.filter((e) => e.field === name);
  const props = {
    name,
    value: form.values[name],
    autoComplete,
    maxLength,
    onChange: (e) => form.change(name, e.target.value),
    "aria-invalid": fieldErrors.length > 0,
  };
  return (
    <label className="field">
      <span>{label}</span>
      {multiline ? <textarea rows={4} {...props} /> : <input type={type} {...props} />}
      {hint && fieldErrors.length === 0 && <small className="muted">{hint}</small>}
      {fieldErrors.map((e) => (
        <small key={e.message} className="error">{e.message}</small>
      ))}
    </label>
  );
}
