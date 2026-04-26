import React from "react";
import Twemoji from "./Twemoji";

const styles = {
  bar: {
    display: "flex",
    alignItems: "center",
    gap: "24px",
    padding: "14px 24px",
    background: "var(--surface)",
    borderBottom: "1px solid var(--border)",
    flexWrap: "wrap",
  },
  title: {
    fontSize: "18px",
    fontWeight: 700,
    color: "var(--text)",
    letterSpacing: "-0.3px",
    marginRight: "auto",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  stat: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    minWidth: "64px",
  },
  statValue: {
    fontSize: "22px",
    fontWeight: 700,
    lineHeight: 1,
  },
  statLabel: {
    fontSize: "11px",
    color: "var(--muted)",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    marginTop: "3px",
  },
  divider: {
    width: "1px",
    height: "36px",
    background: "var(--border)",
  },
  refreshInfo: {
    fontSize: "11px",
    color: "var(--muted)",
  },
};

export default function SummaryBar({ endpoints, lastRefresh }) {
  const total = endpoints.length;
  const up = endpoints.filter((e) => e.status === "UP").length;
  const down = endpoints.filter((e) => e.status === "DOWN").length;
  const degraded = endpoints.filter((e) => e.status === "DEGRADED").length;

  const formatTime = (ts) => {
    if (!ts) return "—";
    return new Date(ts).toLocaleTimeString();
  };

  return (
    <header style={styles.bar}>
      <div style={styles.title}>
        <Twemoji emoji="🛡️" size="22px" />
        <span>Sentinel</span>
      </div>

      <div style={styles.stat}>
        <span style={{ ...styles.statValue, color: "var(--text)" }}>{total}</span>
        <span style={styles.statLabel}>Total</span>
      </div>
      <div style={styles.divider} />
      <div style={styles.stat}>
        <span style={{ ...styles.statValue, color: "var(--up)" }}>{up}</span>
        <span style={styles.statLabel}>Up</span>
      </div>
      <div style={styles.divider} />
      <div style={styles.stat}>
        <span style={{ ...styles.statValue, color: "var(--down)" }}>{down}</span>
        <span style={styles.statLabel}>Down</span>
      </div>
      <div style={styles.divider} />
      <div style={styles.stat}>
        <span style={{ ...styles.statValue, color: "var(--degraded)" }}>{degraded}</span>
        <span style={styles.statLabel}>Degraded</span>
      </div>
      <div style={styles.divider} />
      <span style={styles.refreshInfo}>
        Updated {formatTime(lastRefresh)}
      </span>
    </header>
  );
}
