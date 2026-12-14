import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { api } from "../api.js";
import { modeLabel } from "../missionLabels.js";

const NAPLES = [40.8455, 14.2550];

// R03.5: published missions with a location, on an OpenStreetMap map.
// Each time the map stops moving we ask the API for the missions inside the
// visible area (bbox). The list under the map is always there: it is the
// fallback when map tiles cannot load, and it is accessible to screen readers.
export function MapPage() {
  const containerRef = useRef(null);
  const [missions, setMissions] = useState([]);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const map = L.map(containerRef.current).setView(NAPLES, 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).on("tileerror", () => setTilesFailed(true)).addTo(map);
    const markers = L.layerGroup().addTo(map);

    async function load() {
      // The visible area. When zoomed far out, Leaflet can report values past
      // ±180 / ±90, which the API refuses, so they are capped first.
      const b = map.getBounds();
      const clamp = (n, limit) => Math.max(-limit, Math.min(limit, n)).toFixed(5);
      const bbox = [
        clamp(b.getWest(), 180), clamp(b.getSouth(), 90),
        clamp(b.getEast(), 180), clamp(b.getNorth(), 90),
      ].join(",");
      try {
        const data = await api(`/missions/map?bbox=${bbox}`);
        setMissions(data.missions);
        markers.clearLayers();
        for (const m of data.missions) {
          // The popup is built with DOM nodes and textContent, never from an
          // HTML string, so a mission title can't inject HTML (XSS, NFR-1).
          const popup = document.createElement("div");
          const link = document.createElement("a");
          link.href = `/missions/${m.id}`;
          link.textContent = m.title;
          const info = document.createElement("div");
          info.textContent = `${m.category} · ${modeLabel[m.mode]}`;
          popup.append(link, info);
          L.circleMarker([m.location.latitude, m.location.longitude], {
            radius: 9, weight: 2, color: "#fff", fillOpacity: 0.9,
            fillColor: m.mode === "secret_timed" ? "#2c2a4a" : "#1f6f5c",
          }).bindPopup(popup).addTo(markers);
        }
      } catch (e) {
        setError(e.message);
      }
    }
    map.on("moveend", load);
    load();
    return () => map.remove();
  }, []);

  return (
    <section className="stack">
      <div className="row between">
        <h1>Map</h1>
        <Link className="button secondary" to="/">☰ List</Link>
      </div>
      {tilesFailed && (
        <p className="error" role="alert">The map could not be loaded. The missions in this area are listed below.</p>
      )}
      <div ref={containerRef} className="map" />
      <p className="muted">
        <span className="dot standard" /> Standard · <span className="dot secret_timed" /> Secret timed · Move or zoom the map to search another area.
      </p>
      {error && <p className="error">{error}</p>}
      <div className="card">
        <h2>{missions.length} mission{missions.length === 1 ? "" : "s"} in this area</h2>
        <ul className="plain-list">
          {missions.map((m) => (
            <li key={m.id}>
              <Link to={`/missions/${m.id}`}>{m.title}</Link>{" "}
              <span className="muted">· {m.category} · {modeLabel[m.mode]} · {m.location.latitude.toFixed(4)}, {m.location.longitude.toFixed(4)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
