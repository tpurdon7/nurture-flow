const {
  openDmChannel,
  lookupSlackUserIdByEmail,
  sendReengagementMessage,
} = require("./slack");

function buildDraftEmail({ firstName, meetingLink, ownerName }) {
  return (
    "Subject: Quick catch up?\n\n" +
    `Hi ${firstName || "there"},\n\n` +
    "It's been a while since we last spoke and I wanted to check in.\n\n" +
    "If helpful you can book time here:\n" +
    `${meetingLink || "[add meeting link]"}\n\n` +
    "Best\n" +
    `${ownerName}`
  );
}

function encodeActionValue(payload) {
  return JSON.stringify(payload);
}

function decodeActionValue(value) {
  return JSON.parse(value);
}

function getHubSpotContactUrl({ portalId, contactId }) {
  if (!portalId) {
    return null;
  }

  return `https://app.hubspot.com/contacts/${portalId}/record/0-1/${contactId}`;
}

async function processContacts({ hubspot, slackApp, config, logger = console }) {
  const contacts = await hubspot.searchContacts(config.hubspot.properties.needsReengagement);

  logger.info(`Found ${contacts.length} contact(s) needing re-engagement`);

  for (const contactSummary of contacts) {
    try {
      const contactId = contactSummary.id;
      const contact = await hubspot.getContact(contactId);
      const dealId = await hubspot.getAssociatedDealId(contactId);

      if (!dealId) {
        logger.warn(`Skipping contact ${contactId}: no associated deal`);
        continue;
      }

      const deal = await hubspot.getDeal(dealId);
      const ownerId = deal.properties.hubspot_owner_id;

      if (!ownerId) {
        logger.warn(`Skipping contact ${contactId}: deal has no owner`);
        continue;
      }

      const owner = await hubspot.getOwner(ownerId);
      const ownerName = [owner.firstName, owner.lastName].filter(Boolean).join(" ") || "Owner";
      const draftEmail = buildDraftEmail({
        firstName: contact.properties.firstname,
        meetingLink: contact.properties[config.hubspot.properties.meetingLink],
        ownerName,
      });

      const slackUserId =
        config.slack.testUserId ||
        (await lookupSlackUserIdByEmail(slackApp, owner.email));

      if (!slackUserId) {
        logger.warn(`Skipping contact ${contactId}: could not map owner to Slack user`);
        continue;
      }

      const channel = await openDmChannel(slackApp, slackUserId);
      await sendReengagementMessage(slackApp, channel, {
        contactName: `${contact.properties.firstname || ""} ${contact.properties.lastname || ""}`.trim() || "Unknown contact",
        company: contact.properties.company || "Unknown company",
        dealStage: deal.properties.dealstage || "Unknown stage",
        draftEmail,
        hubspotUrl: getHubSpotContactUrl({
          portalId: config.hubspot.portalId,
          contactId,
        }),
        actionValue: encodeActionValue({ contactId }),
      });
    } catch (error) {
      logger.error("Failed to process contact", {
        contactId: contactSummary.id,
        message: error.message,
      });
    }
  }
}

async function ignoreContact({ hubspot, config, actionValue }) {
  const { contactId } = decodeActionValue(actionValue);

  await hubspot.updateContact(contactId, {
    [config.hubspot.properties.needsReengagement]: false,
    [config.hubspot.properties.lastStatus]: "rejected",
  });
}

async function snoozeContact({ hubspot, config, actionValue }) {
  const { contactId } = decodeActionValue(actionValue);
  const snoozedUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  await hubspot.updateContact(contactId, {
    [config.hubspot.properties.needsReengagement]: false,
    [config.hubspot.properties.snoozedUntil]: snoozedUntil,
    [config.hubspot.properties.lastStatus]: "snoozed",
  });
}

module.exports = {
  buildDraftEmail,
  processContacts,
  ignoreContact,
  snoozeContact,
};
