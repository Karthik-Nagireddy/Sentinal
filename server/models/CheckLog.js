const mongoose = require("mongoose");

const checkLogSchema = new mongoose.Schema({
  endpointId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Endpoint",
    required: true,
    index: true,
  },
  status: {
    type: String,
    enum: ["UP", "DOWN", "DEGRADED"],
    required: true,
  },
  statusCode: { type: Number, default: null },
  latencyMs: { type: Number, default: null },
  timestamp: { type: Date, default: Date.now },
});

// TTL index: auto-delete logs older than 30 days to keep Atlas free tier healthy
checkLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

module.exports = mongoose.model("CheckLog", checkLogSchema);
