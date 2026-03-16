const axios = require("axios");

function createHubSpotClient(config) {
  const client = axios.create({
    baseURL: config.baseUrl,
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      "Content-Type": "application/json",
    },
  });

  async function searchContacts(needsReengagementProperty) {
    const response = await client.post("/crm/v3/objects/contacts/search", {
      filterGroups: [
        {
          filters: [
            {
              propertyName: needsReengagementProperty,
              operator: "EQ",
              value: "true",
            },
          ],
        },
      ],
      properties: [
        "firstname",
        "lastname",
        "email",
        "company",
        "hs_object_id",
        "hubspot_owner_id",
        config.properties.meetingLink,
        config.properties.snoozedUntil,
      ],
      limit: 100,
    });

    const now = Date.now();

    return response.data.results.filter((contact) => {
      const snoozedUntil = contact.properties[config.properties.snoozedUntil];
      return !snoozedUntil || Number(new Date(snoozedUntil)) <= now;
    });
  }

  async function getContact(contactId) {
    const response = await client.get(`/crm/v3/objects/contacts/${contactId}`, {
      params: {
        properties: [
          "firstname",
          "lastname",
          "email",
          "company",
          "hs_object_id",
          config.properties.meetingLink,
        ].join(","),
        associations: "deals",
      },
    });

    return response.data;
  }

  async function getAssociatedDealId(contactId) {
    const response = await client.get(
      `/crm/v4/objects/contacts/${contactId}/associations/deals`,
    );

    return response.data.results[0]?.toObjectId || null;
  }

  async function getDeal(dealId) {
    const response = await client.get(`/crm/v3/objects/deals/${dealId}`, {
      params: {
        properties: "dealname,dealstage,hubspot_owner_id,amount",
      },
    });

    return response.data;
  }

  async function getOwner(ownerId) {
    const response = await client.get(`/crm/v3/owners/${ownerId}`);
    return response.data;
  }

  async function updateContact(contactId, properties) {
    await client.patch(`/crm/v3/objects/contacts/${contactId}`, {
      properties,
    });
  }

  return {
    searchContacts,
    getContact,
    getAssociatedDealId,
    getDeal,
    getOwner,
    updateContact,
  };
}

module.exports = { createHubSpotClient };
