const required = [
  "HUBSPOT_ACCESS_TOKEN",
  "SLACK_BOT_TOKEN",
  "SLACK_SIGNING_SECRET",
];

function getConfig() {
  const missing = required.filter((name) => !process.env[name]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  return {
    port: Number(process.env.PORT || 3000),
    cronSecret: process.env.CRON_SECRET || null,
    hubspot: {
      accessToken: process.env.HUBSPOT_ACCESS_TOKEN,
      baseUrl: process.env.HUBSPOT_BASE_URL || "https://api.hubapi.com",
      portalId: process.env.HUBSPOT_PORTAL_ID || process.env.PORTAL_ID || null,
      properties: {
        needsReengagement:
          process.env.HUBSPOT_CONTACT_NEEDS_REENGAGEMENT_PROPERTY || "needs_reengagement",
        lastStatus:
          process.env.HUBSPOT_CONTACT_LAST_STATUS_PROPERTY || "last_reengagement_status",
        snoozedUntil:
          process.env.HUBSPOT_CONTACT_SNOOZED_UNTIL_PROPERTY || "reengagement_snoozed_until",
        meetingLink:
          process.env.HUBSPOT_CONTACT_MEETING_LINK_PROPERTY || "meeting_link",
      },
    },
    slack: {
      botToken: process.env.SLACK_BOT_TOKEN,
      signingSecret: process.env.SLACK_SIGNING_SECRET,
      testUserId: process.env.SLACK_TEST_USER_ID || null,
    },
    runOnStart: String(process.env.RUN_ON_START || "true").toLowerCase() === "true",
  };
}

module.exports = { getConfig };
