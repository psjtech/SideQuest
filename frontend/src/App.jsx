import { useState } from "react";
import { NavLink, Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth.jsx";
import { ApiPanel } from "./components/ApiPanel.jsx";
import { ExplorePage } from "./pages/ExplorePage.jsx";
import { MapPage } from "./pages/MapPage.jsx";
import { StatusFooter } from "./components/StatusFooter.jsx";
import { LoginPage } from "./pages/LoginPage.jsx";
import { RegisterPage } from "./pages/RegisterPage.jsx";
import { ProfilePage } from "./pages/ProfilePage.jsx";
import { PublicProfilePage } from "./pages/PublicProfilePage.jsx";
import { AdminPage } from "./pages/AdminPage.jsx";
import { MyMissionsPage } from "./pages/MyMissionsPage.jsx";
import { MissionPage } from "./pages/MissionPage.jsx";
import { MissionFormPage } from "./pages/MissionFormPage.jsx";
import { MissionPreviewPage } from "./pages/MissionPreviewPage.jsx";

export function App() {
  const { user, checking, logout } = useAuth();
  // The API panel is a development aid only; it is not in the production build.
  const [panelOpen, setPanelOpen] = useState(import.meta.env.DEV);

  return (
    <div className={panelOpen ? "shell with-panel" : "shell"}>
      <header className="topbar">
        <NavLink to="/" className="brand">SideQuest</NavLink>
        <nav>
          <NavLink to="/" end>Explore</NavLink>
          <NavLink to="/map">Map</NavLink>
          {user ? (
            <>
              <NavLink to="/my/missions">My missions</NavLink>
              {user.role === "ADMIN" && <NavLink to="/admin">Admin</NavLink>}
              <NavLink to="/profile">@{user.username}</NavLink>
              <button className="link" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register">Register</NavLink>
            </>
          )}
          {import.meta.env.DEV && (
            <button className="link" onClick={() => setPanelOpen(!panelOpen)}>
              {panelOpen ? "Hide API" : "Show API"}
            </button>
          )}
        </nav>
      </header>

      <main className="page">
        {checking ? (
          <p className="muted">Loading…</p>
        ) : (
          <Routes>
            <Route path="/" element={<ExplorePage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/login" element={user ? <Navigate to="/profile" /> : <LoginPage />} />
            <Route path="/register" element={user ? <Navigate to="/profile" /> : <RegisterPage />} />
            <Route path="/profile" element={user ? <ProfilePage /> : <Navigate to="/login" />} />
            <Route path="/my/missions" element={user ? <MyMissionsPage /> : <Navigate to="/login" />} />
            <Route path="/missions/new" element={user ? <MissionFormPage /> : <Navigate to="/login" />} />
            <Route path="/missions/:id" element={<MissionPage />} />
            <Route path="/missions/:id/edit" element={user ? <MissionFormPage /> : <Navigate to="/login" />} />
            <Route path="/missions/:id/preview" element={user ? <MissionPreviewPage /> : <Navigate to="/login" />} />
            <Route path="/users/:username" element={<PublicProfilePage />} />
            {/* Not hidden for non-admins on purpose: the page shows the server's 403. */}
            <Route path="/admin" element={user ? <AdminPage /> : <Navigate to="/login" />} />
            <Route path="*" element={<p>Page not found.</p>} />
          </Routes>
        )}
        <StatusFooter />
      </main>

      {panelOpen && <ApiPanel />}
    </div>
  );
}
