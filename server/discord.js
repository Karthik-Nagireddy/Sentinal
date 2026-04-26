const axios = require("axios");

// Track which endpoints have already fired an alert so we don't spam Discord.
// Key: endpointId string, Value: true when alert is active.
const alertState = new Map();

async function sendDownAlert(endpoint, statusCode) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  const id = endpoint._id.toString();
  if (alertState.get(id)) return; // already alerted for this incident

  alertState.set(id, true);

  const payload = {
    username: "Sentinel",
    avatar_url: "https://cdn-icons-png.flaticon.com/512/2910/2910791.png",
    embeds: [
      {
        title: "🔴 Service Down",
        color: 0xff3333,
        fields: [
          { name: "Service", value: endpoint.name, inline: true },
          { name: "URL", value: endpoint.url, inline: true },
          {
            name: "Status Code",
            value: statusCode != null ? String(statusCode) : "No response",
            inline: true,
          },
          {
            name: "Time",
            value: new Date().toUTCString(),
            inline: false,
          },
        ],
        footer: { text: "Sentinel Health Monitor" },
      },
    ],
  };

  try {
    await axios.post(webhookUrl, payload, { timeout: 5000 });
  } catch (err) {
    console.error(`Discord alert failed: ${err.message}`);
  }
}

async function sendRecoveryAlert(endpoint) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) return;

  const id = endpoint._id.toString();
  if (!alertState.get(id)) return; // no active alert to clear

  alertState.delete(id);

  const payload = {
    username: "Sentinel",
    embeds: [
      {
        title: "✅ Service Recovered",
        color: 0x00cc66,
        fields: [
          { name: "Service", value: endpoint.name, inline: true },
          { name: "URL", value: endpoint.url, inline: true },
          { name: "Time", value: new Date().toUTCString(), inline: false },
        ],
        footer: { text: "Sentinel Health Monitor" },
      },
    ],
  };

  try {
    await axios.post(webhookUrl, payload, { timeout: 5000 });
  } catch (err) {
    console.error(`Discord recovery alert failed: ${err.message}`);
  }
}

module.exports = { sendDownAlert, sendRecoveryAlert };
