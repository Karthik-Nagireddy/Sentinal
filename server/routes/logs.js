const express = require("express");
const router = express.Router();
const CheckLog = require("../models/CheckLog");

// GET /api/logs/:endpointId — fetch check history (most recent first, limit 200)
router.get("/:endpointId", async (req, res) => {
  try {
    const logs = await CheckLog.find({ endpointId: req.params.endpointId })
      .sort({ timestamp: -1 })
      .limit(200)
      .lean();
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/logs/:endpointId/uptime — 7-day uptime percentage
router.get("/:endpointId/uptime", async (req, res) => {
  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const logs = await CheckLog.find({
      endpointId: req.params.endpointId,
      timestamp: { $gte: since },
    })
      .select("status")
      .lean();

    if (logs.length === 0) {
      return res.json({ uptime: null, total: 0 });
    }

    const upCount = logs.filter((l) => l.status === "UP").length;
    const uptime = ((upCount / logs.length) * 100).toFixed(2);
    res.json({ uptime: parseFloat(uptime), total: logs.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
