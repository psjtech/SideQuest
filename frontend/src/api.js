// The only place that talks to the backend. Every call is also recorded in a
// small log, which the API panel shows next to the page during development.

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message ?? `Request failed (${status})`);
    this.status = status;
    this.code = body?.error?.code;
    this.fields = body?.error?.details?.fields ?? []; // 422 field errors
  }
}

let log = [];
const listeners = new Set();

export const apiLog = {
  get: () => log,
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  clear() {
    log = [];
    listeners.forEach((l) => l());
  },
};

// Never show a password in the panel, even your own.
function hidePasswords(body) {
  if (!body) return undefined;
  return Object.fromEntries(
    Object.entries(body).map(([k, v]) => [k, /password/i.test(k) ? "••••••" : v]),
  );
}

export async function api(path, { method = "GET", body } = {}) {
  const url = `/api${path}`;
  const started = performance.now();
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin", // send the session cookie
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  log = [
    {
      id: crypto.randomUUID(),
      method,
      url,
      request: hidePasswords(body),
      status: response.status,
      response: data,
      ms: Math.round(performance.now() - started),
      at: new Date(),
    },
    ...log,
  ].slice(0, 50);
  listeners.forEach((l) => l());

  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}
