import React, { useEffect, useState } from "react";
import axios from "axios";
import MonitorChart from "./MonitorChart";

const STATUS_COLOR = {
  UP: "#3fb950",
  DOWN: "#f85149",
  DEGRADED: "#d29922",
};

const STATUS_BG = {
  UP: "rgba(63,185,80,0.10)",
  DOWN: "rgba(248,81,73,0.10)",
  DEGRADED: "rgba(210,153,34,0.10)",
};

function calcUptimePct(logs, windowMs) {
  const since = Date.now() - windowMs;
  const slice = logs.filter((l) => new Date(l.timestamp).getTime() >= since);
  if (slice.length === 0) return null;
  const up = slice.filter((l) => l.status === "UP").length;
  return ((up / slice.length) * 100).toFixed(2);
}

export default function EndpointCard({ endpoint, onDelete, lastRefresh }) {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    fetchLogs();
  }, [endpoint._id, lastRefresh]);

  async function fetchLogs() {
    try {
      const res = await axios.get(`/api/logs/${endpoint._id}`);
      setLogs(res.data);
    } catch {
      // non-critical
    }
  }

  const status = endpoint.status || "UNKNOWN";
  const color = STATUS_COLOR[status] || "#8b949e";
  const bg = STATUS_BG[status] || "rgba(139,148,158,0.10)";

  const uptime24h = calcUptimePct(logs, 24 * 60 * 60 * 1000);
  const uptime7d = calcUptimePct(logs, 7 * 24 * 60 * 60 * 1000);

  const lastChecked = endpoint.lastChecked
    ? new Date(endpoint.lastChecked).toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "—";

  return (
    <div
      style={{
        background: "#161b22",
        border: `1px solid ${status !== "UNKNOWN" ? color + "33" : "#30363d"}`,
        borderRadius: "10px",
        padding: "18px",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
        transition: "border-color 0.2s",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: "15px",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: "#e6edf3",
            }}
          >
            {endpoint.name}
          </div>
          <div
            style={{
              color: "#8b949e",
              fontSize: "11px",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              marginTop: "2px",
            }}
          >
            {endpoint.url}
          </div>
        </div>
        <span
          style={{
            fontSize: "11px",
            fontWeight: 700,
            padding: "3px 10px",
            borderRadius: "99px",
            letterSpacing: "0.6px",
            flexShrink: 0,
            color,
            background: bg,
          }}
        >
          {status}
        </span>
      </div>

      {/* Stats row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: "8px",
        }}
      >
        {[
          {
            label: "Latency",
            value: endpoint.latencyMs != null ? `${endpoint.latencyMs} ms` : "—",
            color,
          },
          {
            label: "HTTP",
            value: endpoint.statusCode ?? "—",
            color: "#e6edf3",
          },
          {
            label: "24h uptime",
            value: uptime24h != null ? `${uptime24h}%` : "—",
            color: uptime24h >= 99 ? "#3fb950" : uptime24h >= 95 ? "#d29922" : "#f85149",
          },
          {
            label: "7d uptime",
            value: uptime7d != null ? `${uptime7d}%` : "—",
            color: uptime7d >= 99 ? "#3fb950" : uptime7d >= 95 ? "#d29922" : "#f85149",
          },
        ].map(({ label, value, color: c }) => (
          <div
            key={label}
            style={{
              background: "#0d1117",
              borderRadius: "6px",
              padding: "8px 10px",
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            <span style={{ fontSize: "13px", fontWeight: 700, color: c }}>{value}</span>
            <span style={{ fontSize: "10px", color: "#8b949e", textTransform: "uppercase", letterSpacing: "0.4px" }}>
              {label}
            </span>
          </div>
        ))}
      </div>

      {/* Charts */}
      <MonitorChart logs={logs} />

      {/* Footer */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "11px", color: "#8b949e" }}>
          Last checked <strong style={{ color: "#e6edf3" }}>{lastChecked}</strong>
        </span>
        <button
          onClick={() => onDelete(endpoint._id)}
          style={{
            background: "none",
            border: "1px solid #30363d",
            color: "#8b949e",
            borderRadius: "4px",
            padding: "3px 10px",
            fontSize: "11px",
            cursor: "pointer",
            transition: "color 0.15s, border-color 0.15s",
          }}
          onMouseEnter={(e) => {
            e.target.style.color = "#f85149";
            e.target.style.borderColor = "#f85149";
          }}
          onMouseLeave={(e) => {
            e.target.style.color = "#8b949e";
            e.target.style.borderColor = "#30363d";
          }}
        >
          Remove
        </button>
      </div>
    </div>
  );
}
