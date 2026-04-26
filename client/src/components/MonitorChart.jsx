import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";

const STATUS_COLOR = {
  UP: "#3fb950",
  DOWN: "#f85149",
  DEGRADED: "#d29922",
  UNKNOWN: "#30363d",
};

const EMPTY_COLOR = "#21262d";

function formatTs(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const BarTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div
      style={{
        background: "#1c2128",
        border: "1px solid #30363d",
        borderRadius: "6px",
        padding: "8px 12px",
        fontSize: "12px",
        color: "#e6edf3",
        lineHeight: 1.7,
        pointerEvents: "none",
      }}
    >
      <div style={{ color: STATUS_COLOR[d.status] || "#8b949e", fontWeight: 700, marginBottom: 2 }}>
        {d.status}
      </div>
      <div>{d.latency != null ? `${d.latency} ms` : "No response"}</div>
      <div style={{ color: "#8b949e", fontSize: "11px" }}>{formatTs(d.timestamp)}</div>
    </div>
  );
};

function UptimeStrip({ logs, totalSlots = 90 }) {
  const [hovered, setHovered] = useState(null);

  const filled = logs.slice(0, totalSlots);
  const empty = Math.max(0, totalSlots - filled.length);
  const orderedLogs = [...filled].reverse(); // oldest → newest

  return (
    <div style={{ position: "relative" }}>
      <div style={{ display: "flex", gap: "2px", alignItems: "stretch", height: "28px" }}>
        {Array.from({ length: empty }).map((_, i) => (
          <div key={`e-${i}`} style={{ flex: 1, background: EMPTY_COLOR, borderRadius: "2px", opacity: 0.4 }} />
        ))}
        {orderedLogs.map((log, i) => (
          <div
            key={log._id || i}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
            style={{
              flex: 1,
              background: STATUS_COLOR[log.status] || EMPTY_COLOR,
              borderRadius: "2px",
              opacity: hovered === i ? 1 : 0.8,
              transition: "opacity 0.1s, transform 0.1s",
              transform: hovered === i ? "scaleY(1.2)" : "scaleY(1)",
              transformOrigin: "bottom",
              cursor: "default",
              position: "relative",
            }}
          >
            {hovered === i && (
              <div style={{
                position: "absolute",
                bottom: "calc(100% + 8px)",
                left: "50%",
                transform: "translateX(-50%)",
                background: "#1c2128",
                border: "1px solid #30363d",
                borderRadius: "6px",
                padding: "7px 10px",
                whiteSpace: "nowrap",
                fontSize: "11px",
                color: "#e6edf3",
                zIndex: 20,
                pointerEvents: "none",
                boxShadow: "0 4px 16px rgba(0,0,0,0.5)",
                lineHeight: 1.6,
              }}>
                <div style={{ fontWeight: 700, color: STATUS_COLOR[log.status] }}>{log.status}</div>
                <div style={{ color: "#8b949e" }}>{formatTs(log.timestamp)}</div>
                {log.latencyMs != null && <div>{log.latencyMs} ms</div>}
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px", fontSize: "10px", color: "#8b949e" }}>
        <span>{filled.length > 0 ? `${filled.length} checks ago` : "No data"}</span>
        <span>Now</span>
      </div>
    </div>
  );
}

export default function MonitorChart({ logs }) {
  // logs arrive newest-first; reverse for chronological bar chart
  const chronological = [...logs].reverse().slice(-60);

  const barData = chronological.map((l) => ({
    latency: l.latencyMs ?? 0,
    status: l.status,
    timestamp: l.timestamp,
    hasData: l.latencyMs != null,
  }));

  // Average latency of UP checks only
  const upChecks = chronological.filter((l) => l.latencyMs != null);
  const avgLatency =
    upChecks.length > 0
      ? Math.round(upChecks.reduce((s, l) => s + l.latencyMs, 0) / upChecks.length)
      : null;

  const hasAny = logs.length > 0;

  if (!hasAny) {
    return (
      <div
        style={{
          height: 90,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#8b949e",
          fontSize: "12px",
          border: "1px dashed #30363d",
          borderRadius: "6px",
        }}
      >
        Waiting for first check…
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {/* Response time bar chart */}
      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "10px",
            color: "#8b949e",
            marginBottom: "4px",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}
        >
          <span>Response time</span>
          {avgLatency != null && <span>avg {avgLatency} ms</span>}
        </div>
        <ResponsiveContainer width="100%" height={72}>
          <BarChart
            data={barData}
            barSize={5}
            barCategoryGap="20%"
            margin={{ top: 2, right: 0, left: 0, bottom: 0 }}
          >
            <YAxis hide domain={[0, (max) => Math.max(max * 1.2, 100)]} />
            <Tooltip
              content={<BarTooltip />}
              cursor={{ fill: "rgba(255,255,255,0.04)" }}
            />
            <Bar dataKey="latency" radius={[2, 2, 0, 0]} minPointSize={3}>
              {barData.map((entry, i) => (
                <Cell
                  key={i}
                  fill={STATUS_COLOR[entry.status] || EMPTY_COLOR}
                  fillOpacity={entry.hasData ? 0.9 : 0.4}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Uptime timeline strip */}
      <div>
        <div
          style={{
            fontSize: "10px",
            color: "#8b949e",
            marginBottom: "4px",
            textTransform: "uppercase",
            letterSpacing: "0.5px",
          }}
        >
          Check history
        </div>
        <UptimeStrip logs={logs} totalSlots={90} />
      </div>
    </div>
  );
}
