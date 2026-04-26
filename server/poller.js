/**
 * POLLING ENGINE
 *
 * Current: node-cron fires every POLL_INTERVAL_SECONDS, pings all endpoints
 * concurrently via Promise.allSettled(), then persists results.
 *
 * Scaling to 5000+ endpoints — swap node-cron for a message queue:
 *   1. On startup, publish one SQS/BullMQ job per endpoint with a scheduled
 *      delay equal to its next check time.
 *   2. Each worker consumes a job, pings the endpoint, writes the result,
 *      then enqueues the NEXT job for that endpoint (self-scheduling pattern).
 *   3. Workers scale horizontally — AWS Lambda or k8s pods consume the queue
 *      independently, so 5000 endpoints fan out across many workers instead of
 *      blocking a single event loop tick.
 *   4. Dead-letter queue captures endpoints that consistently fail to process
 *      so ops can inspect them without losing data.
 *   BullMQ example: `queue.add('ping', { endpointId }, { delay: intervalMs })`
 */

const cron = require("node-cron");
const axios = require("axios");
const Endpoint = require("./models/Endpoint");
const CheckLog = require("./models/CheckLog");
const { sendDownAlert, sendRecoveryAlert } = require("./discord");

// In-memory state per endpoint (keyed by endpointId string)
const state = new Map();
// latestStatuses exposed to the endpoints route so we don't re-query DB on every poll
const latestStatuses = new Map();

function getState(id) {
  if (!state.has(id)) {
    state.set(id, {
      consecutiveFailures: 0,
      pingCount: 0,
      lastStatus: null,
      lastWrittenStatus: null,
    });
  }
  return state.get(id);
}

function getLatestStatuses() {
  return latestStatuses;
}

function resolveStatus(statusCode, error) {
  if (error || !statusCode) return "DOWN";
  if (statusCode >= 200 && statusCode < 400) return "UP";
  return "DOWN";
}

async function pingEndpoint(endpoint) {
  const start = Date.now();
  let statusCode = null;
  let error = null;

  try {
    const response = await axios.get(endpoint.url, {
      timeout: 10000,
      validateStatus: () => true, // treat all HTTP codes as resolved, not thrown
    });
    statusCode = response.status;
  } catch (err) {
    error = err;
  }

  const latencyMs = Date.now() - start;
  return { statusCode, latencyMs, error };
}

async function checkEndpoint(endpoint) {
  const id = endpoint._id.toString();
  const s = getState(id);

  s.pingCount += 1;

  const { statusCode, latencyMs, error } = await pingEndpoint(endpoint);
  let status = resolveStatus(statusCode, error);

  // Circuit breaker: 3 consecutive failures → DEGRADED
  if (status === "DOWN") {
    s.consecutiveFailures += 1;
    if (s.consecutiveFailures >= 3) {
      status = "DEGRADED";
    }
  } else {
    s.consecutiveFailures = 0;
  }

  // Update live status cache (always)
  latestStatuses.set(id, {
    status,
    statusCode,
    latencyMs: status === "UP" || status === "DEGRADED" ? latencyMs : null,
    lastChecked: new Date().toISOString(),
  });

  // Discord alerting
  if (status !== "UP" && s.lastStatus === "UP") {
    await sendDownAlert(endpoint, statusCode).catch(() => {});
  } else if (status === "UP" && s.lastStatus !== "UP" && s.lastStatus !== null) {
    await sendRecoveryAlert(endpoint).catch(() => {});
  }

  s.lastStatus = status;

  try {
    await CheckLog.create({
      endpointId: endpoint._id,
      status,
      statusCode,
      latencyMs: status !== "DOWN" ? latencyMs : null,
      timestamp: new Date(),
    });
  } catch (dbErr) {
    console.error(`DB write failed for ${endpoint.name}: ${dbErr.message}`);
  }
}

async function runPoll() {
  let endpoints;
  try {
    endpoints = await Endpoint.find().lean();
  } catch (err) {
    console.error(`Failed to load endpoints: ${err.message}`);
    return;
  }

  if (endpoints.length === 0) return;

  // Ping ALL endpoints concurrently — one slow endpoint never blocks others.
  // Promise.allSettled ensures a thrown error in one check never aborts the rest.
  const results = await Promise.allSettled(
    endpoints.map((ep) => checkEndpoint(ep))
  );

  results.forEach((result, i) => {
    if (result.status === "rejected") {
      console.error(
        `Unhandled error checking ${endpoints[i].name}: ${result.reason}`
      );
    }
  });

  console.log(`[${new Date().toISOString()}] Polled ${endpoints.length} endpoint(s)`);
}

function startPoller() {
  const intervalSeconds = parseInt(process.env.POLL_INTERVAL_SECONDS || "60", 10);
  const cronExpression = `*/${intervalSeconds} * * * * *`;

  // Run once immediately on startup so the dashboard isn't blank for 60s
  runPoll();

  cron.schedule(cronExpression, runPoll);
  console.log(`Poller started — interval: ${intervalSeconds}s`);
}

module.exports = { startPoller, getLatestStatuses };
