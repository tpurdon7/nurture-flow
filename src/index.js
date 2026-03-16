require("dotenv").config();

const cron = require("node-cron");
const express = require("express");

const { getConfig } = require("./config");
const { createHubSpotClient } = require("./hubspot");
const { createSlackApp } = require("./slack");
const { processContacts, ignoreContact, snoozeContact } = require("./service");

async function main() {
  const config = getConfig();
  const hubspot = createHubSpotClient(config.hubspot);

  const { app: slackApp, receiver } = createSlackApp(config.slack, {
    ignore: async ({ actionValue, respond }) => {
      await ignoreContact({ hubspot, config, actionValue });
      await respond({
        text: "Ignored. HubSpot was updated with `last_reengagement_status = rejected`.",
        replace_original: false,
      });
    },
    snooze: async ({ actionValue, respond }) => {
      await snoozeContact({ hubspot, config, actionValue });
      await respond({
        text: "Snoozed for 7 days. HubSpot was updated.",
        replace_original: false,
      });
    },
  });

  const server = express();
  server.use("/", receiver.router);

  server.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  server.listen(config.port, () => {
    console.log(`Server listening on port ${config.port}`);
  });

  const runJob = async () => {
    console.log(`Running sync at ${new Date().toISOString()}`);
    await processContacts({ hubspot, slackApp, config });
  };

  cron.schedule("0 * * * *", () => {
    runJob().catch((error) => {
      console.error("Hourly sync failed", error);
    });
  });

  if (config.runOnStart) {
    await runJob();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
