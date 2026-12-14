export function FormMessage({ message }) {
  if (!message) return null;
  return (
    <p className={message.type === "ok" ? "ok" : "error"} role={message.type === "ok" ? "status" : "alert"}>
      {message.text}
    </p>
  );
}
