# HubSpot Re-engagement Slack Notifier

This is a very small Node.js project that runs every hour, finds HubSpot contacts where `needs_reengagement = true`, builds a short follow-up email draft, and sends that draft to the deal owner in Slack.

For Vercel, the hourly cron route is:

```text
/api/cron/reengagement
```

## What it does

Every hour the app:

1. Searches HubSpot contacts with `needs_reengagement = true`
2. Fetches each contact
3. Fetches the contact's associated deal
4. Fetches the deal owner
5. Builds this email draft:

```text
Subject: Quick catch up?

Hi {firstName},

It’s been a while since we last spoke and I wanted to check in.

If helpful you can book time here:
{meetingLink}

Best
{ownerName}
```

6. Sends the deal owner a Slack DM with:
   - contact name
   - company
   - deal stage
   - the draft email
   - buttons for `Open in HubSpot`, `Snooze 7 days`, and `Ignore`

When someone clicks a button:

- `Ignore`
  - sets `needs_reengagement = false`
  - sets `last_reengagement_status = rejected`

- `Snooze 7 days`
  - sets `needs_reengagement = false`
  - sets `reengagement_snoozed_until = now + 7 days`
  - sets `last_reengagement_status = snoozed`

## Folder structure

```text
src/
  config.js      environment variable parsing
  hubspot.js     HubSpot API calls
  slack.js       Slack app and message sending
  service.js     main business logic
  index.js       server + cron startup
api/
  cron/
    reengagement.js   Vercel cron route
vercel.json           Vercel cron schedule
```

## Requirements

- Node.js 18+
- A HubSpot private app token
- A Slack bot token and signing secret
- A public URL for Slack interactive actions in development (for example ngrok)

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Create your environment file

```bash
cp .env.example .env
```

Then fill in the values in `.env`.

## Environment variables

Required:

- `HUBSPOT_ACCESS_TOKEN`
- `SLACK_BOT_TOKEN`
- `SLACK_SIGNING_SECRET`

Common optional values:

- `PORT=3000`
- `CRON_SECRET=...` to protect the Vercel cron route
- `HUBSPOT_BASE_URL=https://api.hubapi.com`
- `HUBSPOT_PORTAL_ID=123456` for the `Open in HubSpot` button
- `HUBSPOT_CONTACT_NEEDS_REENGAGEMENT_PROPERTY=needs_reengagement`
- `HUBSPOT_CONTACT_LAST_STATUS_PROPERTY=last_reengagement_status`
- `HUBSPOT_CONTACT_SNOOZED_UNTIL_PROPERTY=reengagement_snoozed_until`
- `HUBSPOT_CONTACT_MEETING_LINK_PROPERTY=meeting_link`
- `SLACK_TEST_USER_ID=` to force all DMs to one Slack user while testing
- `RUN_ON_START=true` to run once immediately when the app boots

## Slack setup

Create a Slack app and enable:

- `chat:write`
- `im:write`
- Interactivity

Set the Slack Interactivity Request URL to:

```text
https://your-domain-or-ngrok-url/slack/events
```

## HubSpot setup

This project assumes these contact properties exist in HubSpot:

- `needs_reengagement`
- `last_reengagement_status`
- `reengagement_snoozed_until`
- `meeting_link`

It also assumes each target contact has:

- an associated deal
- a deal owner

## Run the app

```bash
npm start
```

You should see logs when:

- the server starts
- the hourly sync runs
- a contact is skipped because it has no deal, no owner, or no Slack mapping

## Vercel cron setup

This repo now includes [/Users/tompurdon/Desktop/hubspot-sender/vercel.json](/Users/tompurdon/Desktop/hubspot-sender/vercel.json) with an hourly cron entry:

```json
{
  "crons": [
    {
      "path": "/api/cron/reengagement",
      "schedule": "0 * * * *"
    }
  ]
}
```

The route Vercel should call is:

```text
/api/cron/reengagement
```

If you set `CRON_SECRET` in Vercel project environment variables, Vercel will call the route with:

```text
Authorization: Bearer <CRON_SECRET>
```

The handler for that route lives in [/Users/tompurdon/Desktop/hubspot-sender/api/cron/reengagement.js](/Users/tompurdon/Desktop/hubspot-sender/api/cron/reengagement.js).

## Important note about Slack user mapping

This example keeps the mapping simple.

Right now it tries this order:

1. `SLACK_TEST_USER_ID`, if set
2. Slack `users.lookupByEmail` using the HubSpot deal owner's email

In a real project, you will probably want a better mapping between HubSpot owners and Slack users, for example:

- store the Slack user ID in HubSpot owner data
- keep a local mapping table
- sync owners into your own user table

## Development tips

- Use `SLACK_TEST_USER_ID` first so all test messages go to you
- Use ngrok or another tunnel so Slack can reach your local `/slack/events` endpoint
- Start with one test contact in HubSpot

## Future improvements

- prevent duplicate DMs for the same contact
- page through more than 100 contacts
- match HubSpot owners to Slack users by email
- add retries and better logging
- deploy as a small background service
