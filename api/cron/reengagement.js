const { getConfig } = require("../../src/config");
const { createHubSpotClient } = require("../../src/hubspot");
const { createSlackClient } = require("../../src/slack");
const { processContacts } = require("../../src/service");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const config = getConfig();

  if (config.cronSecret) {
    const expected = `Bearer ${config.cronSecret}`;
    const provided = req.headers.authorization || "";

    if (provided !== expected) {
      return res.status(401).json({ ok: false, error: "Unauthorized" });
    }
  }

  try {
    const hubspot = createHubSpotClient(config.hubspot);
    const slackApp = createSlackClient(config.slack);

    await processContacts({ hubspot, slackApp, config });

    return res.status(200).json({
      ok: true,
      route: "/api/cron/reengagement",
      ranAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Vercel cron run failed", error);
    return res.status(500).json({
      ok: false,
      error: error.message,
    });
  }
};
