const { App, ExpressReceiver } = require("@slack/bolt");
const { WebClient } = require("@slack/web-api");

function createSlackApp(config, handlers) {
  const receiver = new ExpressReceiver({
    signingSecret: config.signingSecret,
    endpoints: "/slack/events",
  });

  const app = new App({
    token: config.botToken,
    receiver,
  });

  app.action("ignore_reengagement", async ({ ack, body, action, respond }) => {
    await ack();
    await handlers.ignore({
      actionValue: action.value,
      userId: body.user.id,
      respond,
    });
  });

  app.action("snooze_reengagement", async ({ ack, body, action, respond }) => {
    await ack();
    await handlers.snooze({
      actionValue: action.value,
      userId: body.user.id,
      respond,
    });
  });

  return { app, receiver };
}

function createSlackClient(config) {
  return {
    client: new WebClient(config.botToken),
  };
}

async function openDmChannel(app, slackUserId) {
  const result = await app.client.conversations.open({
    users: slackUserId,
  });

  return result.channel.id;
}

async function lookupSlackUserIdByEmail(app, email) {
  if (!email) {
    return null;
  }

  try {
    const result = await app.client.users.lookupByEmail({ email });
    return result.user.id;
  } catch (_error) {
    return null;
  }
}

async function sendReengagementMessage(app, channel, payload) {
  const actions = [];

  if (payload.hubspotUrl) {
    actions.push({
      type: "button",
      text: {
        type: "plain_text",
        text: "Open in HubSpot",
      },
      url: payload.hubspotUrl,
    });
  }

  actions.push(
    {
      type: "button",
      text: {
        type: "plain_text",
        text: "Snooze 7 days",
      },
      style: "primary",
      action_id: "snooze_reengagement",
      value: payload.actionValue,
    },
    {
      type: "button",
      text: {
        type: "plain_text",
        text: "Ignore",
      },
      style: "danger",
      action_id: "ignore_reengagement",
      value: payload.actionValue,
      confirm: {
        title: {
          type: "plain_text",
          text: "Ignore this contact?",
        },
        text: {
          type: "mrkdwn",
          text: "This will mark the contact as rejected in HubSpot.",
        },
        confirm: {
          type: "plain_text",
          text: "Ignore",
        },
        deny: {
          type: "plain_text",
          text: "Cancel",
        },
      },
    },
  );

  await app.client.chat.postMessage({
    channel,
    text: `Re-engagement draft for ${payload.contactName}`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text:
            `*Contact:* ${payload.contactName}\n` +
            `*Company:* ${payload.company}\n` +
            `*Deal stage:* ${payload.dealStage}\n` +
            `*Draft email:*\n${payload.draftEmail}`,
        },
      },
      {
        type: "actions",
        elements: actions,
      },
    ],
  });
}

module.exports = {
  createSlackApp,
  createSlackClient,
  openDmChannel,
  lookupSlackUserIdByEmail,
  sendReengagementMessage,
};
