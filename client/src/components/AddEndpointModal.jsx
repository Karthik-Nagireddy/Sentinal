import React, { useState, useEffect, useRef } from "react";
import axios from "axios";

const overlay = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.6)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 100,
  padding: "16px",
};

const modal = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  padding: "24px",
  width: "100%",
  maxWidth: "420px",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
};

const fieldStyle = {
  display: "flex",
  flexDirection: "column",
  gap: "6px",
};

const labelStyle = {
  fontSize: "12px",
  color: "var(--muted)",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
};

const inputStyle = {
  background: "var(--bg)",
  border: "1px solid var(--border)",
  borderRadius: "4px",
  color: "var(--text)",
  padding: "8px 12px",
  outline: "none",
  width: "100%",
};

const btnRow = {
  display: "flex",
  gap: "8px",
  justifyContent: "flex-end",
};

const primaryBtn = {
  background: "var(--accent)",
  color: "#000",
  border: "none",
  borderRadius: "4px",
  padding: "8px 18px",
  fontWeight: 600,
};

const cancelBtn = {
  background: "none",
  border: "1px solid var(--border)",
  color: "var(--muted)",
  borderRadius: "4px",
  padding: "8px 18px",
};

export default function AddEndpointModal({ onClose, onAdded }) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const nameRef = useRef(null);

  useEffect(() => {
    nameRef.current?.focus();
    const handleKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!name.trim() || !url.trim()) {
      setError("Both fields are required.");
      return;
    }
    setLoading(true);
    try {
      const res = await axios.post("/api/endpoints", {
        name: name.trim(),
        url: url.trim(),
      });
      onAdded(res.data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to add endpoint.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={modal}>
        <h2 style={{ fontSize: "16px", fontWeight: 700 }}>Add Endpoint</h2>
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={fieldStyle}>
            <label style={labelStyle}>Name</label>
            <input
              ref={nameRef}
              style={inputStyle}
              placeholder="My API"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div style={fieldStyle}>
            <label style={labelStyle}>URL</label>
            <input
              style={inputStyle}
              placeholder="https://api.example.com/health"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          {error && (
            <p style={{ color: "var(--down)", fontSize: "12px" }}>{error}</p>
          )}
          <div style={btnRow}>
            <button type="button" style={cancelBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" style={primaryBtn} disabled={loading}>
              {loading ? "Adding…" : "Add"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
