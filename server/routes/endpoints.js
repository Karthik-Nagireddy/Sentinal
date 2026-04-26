const express = require("express");
const router = express.Router();
const Endpoint = require("../models/Endpoint");
const CheckLog = require("../models/CheckLog");
const { getLatestStatuses } = require("../poller");

// GET /api/endpoints — list all endpoints enriched with live status
router.get("/", async (req, res) => {
  try {
    const endpoints = await Endpoint.find().sort({ createdAt: 1 }).lean();
    const latestStatuses = getLatestStatuses();

    const enriched = endpoints.map((ep) => {
      const live = latestStatuses.get(ep._id.toString()) || {};
      return { ...ep, ...live };
    });

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/endpoints — add a new endpoint
router.post("/", async (req, res) => {
  try {
    const { name, url } = req.body;
    if (!name || !url) {
      return res.status(400).json({ error: "name and url are required" });
    }

    // Basic URL validation
    try {
      new URL(url);
    } catch {
      return res.status(400).json({ error: "Invalid URL format" });
    }

    const endpoint = new Endpoint({ name, url });
    await endpoint.save();
    res.status(201).json(endpoint);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/endpoints/:id — remove an endpoint and its logs
router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Endpoint.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Endpoint not found" });

    await CheckLog.deleteMany({ endpointId: req.params.id });
    res.json({ message: "Endpoint removed" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
