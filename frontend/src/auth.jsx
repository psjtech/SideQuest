import { createContext, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

// Keeps "who is logged in" for the whole app. The real proof of login is the
// HttpOnly session cookie, which JavaScript cannot read; so on start we ask
// the server with GET /api/me.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    api("/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null)) // 401 = not logged in
      .finally(() => setChecking(false));
  }, []);

  const value = {
    user,
    setUser,
    checking,
    async register(fields) {
      const data = await api("/auth/register", { method: "POST", body: fields });
      setUser(data.user);
    },
    async login(fields) {
      const data = await api("/auth/login", { method: "POST", body: fields });
      setUser(data.user);
    },
    async logout() {
      await api("/auth/logout", { method: "POST" });
      setUser(null);
    },
    async refresh() {
      try {
        setUser((await api("/me")).user);
      } catch {
        setUser(null);
      }
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
