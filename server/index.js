require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { connectDB } = require("./db");
const endpointRoutes = require("./routes/endpoints");
const logRoutes = require("./routes/logs");
const { startPoller } = require("./poller");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use("/api/endpoints", endpointRoutes);
app.use("/api/logs", logRoutes);

app.get("/health", (req, res) => res.json({ status: "ok" }));

// 404 fallthrough
app.use((req, res) => res.status(404).json({ error: "Not found" }));

// Central error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error" });
});

async function main() {
  await connectDB();
  startPoller();
  app.listen(PORT, () => console.log(`Sentinel server listening on :${PORT}`));
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
