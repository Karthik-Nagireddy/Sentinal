import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import SummaryBar from "./components/SummaryBar";
import EndpointCard from "./components/EndpointCard";
import AddEndpointModal from "./components/AddEndpointModal";
import Twemoji from "./components/Twemoji";

const REFRESH_INTERVAL_MS = 15_000;

const styles = {
  layout: { minHeight: "100vh", display: "flex", flexDirection: "column" },
  main: { flex: 1, padding: "24px", maxWidth: "1400px", margin: "0 auto", width: "100%" },
  toolbar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "20px",
  },
  sectionTitle: { fontSize: "13px", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.5px" },
  addBtn: {
    background: "var(--accent)",
    color: "#000",
    border: "none",
    borderRadius: "6px",
    padding: "8px 16px",
    fontWeight: 600,
    fontSize: "13px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
    gap: "16px",
  },
  empty: {
    gridColumn: "1/-1",
    textAlign: "center",
    padding: "64px 24px",
    color: "var(--muted)",
  },
  emptyIcon: { fontSize: "48px", marginBottom: "12px" },
  emptyText: { fontSize: "16px", marginBottom: "6px", color: "var(--text)" },
  emptySubtext: { fontSize: "13px" },
  errorBanner: {
    background: "rgba(248,81,73,0.12)",
    border: "1px solid rgba(248,81,73,0.3)",
    borderRadius: "6px",
    padding: "10px 16px",
    color: "var(--down)",
    fontSize: "13px",
    marginBottom: "16px",
  },
};

export default function App() {
  const [endpoints, setEndpoints] = useState([]);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState("");

  const fetchEndpoints = useCallback(async () => {
    try {
      const res = await axios.get("/api/endpoints");
      setEndpoints(res.data);
      setLastRefresh(new Date());
      setError("");
    } catch (err) {
      setError("Could not reach the Sentinel server. Is it running?");
    }
  }, []);

  useEffect(() => {
    fetchEndpoints();
    const timer = setInterval(fetchEndpoints, REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [fetchEndpoints]);

  async function handleDelete(id) {
    if (!window.confirm("Remove this endpoint and all its history?")) return;
    try {
      await axios.delete(`/api/endpoints/${id}`);
      setEndpoints((prev) => prev.filter((e) => e._id !== id));
    } catch {
      setError("Failed to delete endpoint.");
    }
  }

  function handleAdded(newEndpoint) {
    setEndpoints((prev) => [...prev, newEndpoint]);
  }

  return (
    <div style={styles.layout}>
      <SummaryBar endpoints={endpoints} lastRefresh={lastRefresh} />

      <main style={styles.main}>
        {error && <div style={styles.errorBanner}>{error}</div>}

        <div style={styles.toolbar}>
          <span style={styles.sectionTitle}>
            {endpoints.length} endpoint{endpoints.length !== 1 ? "s" : ""} monitored
          </span>
          <button style={styles.addBtn} onClick={() => setShowModal(true)}>
            + Add Endpoint
          </button>
        </div>

        <div style={styles.grid}>
          {endpoints.length === 0 && !error ? (
            <div style={styles.empty}>
              <div style={styles.emptyIcon}><Twemoji emoji="📡" size="48px" /></div>
              <div style={styles.emptyText}>No endpoints yet</div>
              <div style={styles.emptySubtext}>
                Click <strong>+ Add Endpoint</strong> to start monitoring a service
              </div>
            </div>
          ) : (
            endpoints.map((ep) => (
              <EndpointCard key={ep._id} endpoint={ep} onDelete={handleDelete} lastRefresh={lastRefresh} />
            ))
          )}
        </div>
      </main>

      {showModal && (
        <AddEndpointModal
          onClose={() => setShowModal(false)}
          onAdded={handleAdded}
        />
      )}
    </div>
  );
}
