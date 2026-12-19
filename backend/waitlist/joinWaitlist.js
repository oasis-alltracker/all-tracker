const { normalizeEmail } = require("../utils/signInCode");

// One item per address, all in one partition so the list is a single query:
//   { PK: "waitlist", SK: email, email, joinedAt, source: "website" }
// Nothing else is stored: no IP address, no browser details.
const WAITLIST_PK = "waitlist";

class JoinWaitlist {
  constructor(db) {
    this.DB = db;
  }

  // Answers { joined: true } for any valid address, including one already on
  // the list, so the form never reveals who has joined.
  async joinWaitlist(rawBody) {
    try {
      const body = parse(rawBody);
      if (!body) {
        return response(400, "Invalid request");
      }

      // A field people can't see, so only bots fill it in. They get the same
      // answer as everyone else, and nothing is saved.
      if (body.website) {
        return response(200, { joined: true });
      }

      const email = normalizeEmail(body.email);
      if (!email) {
        return response(400, "Invalid email");
      }

      await this.add(email);
      return response(200, { joined: true });
    } catch (e) {
      console.log(e);
      return response(500, "Request failed");
    }
  }

  // Keeps the first joinedAt if the address is already on the list.
  async add(email) {
    try {
      await this.DB.updateItem(
        "SET #email = :email, #joinedAt = :joinedAt, #source = :source",
        { PK: WAITLIST_PK, SK: email },
        {
          "#PK": "PK",
          "#email": "email",
          "#joinedAt": "joinedAt",
          "#source": "source",
        },
        {
          ":email": email,
          ":joinedAt": new Date().toISOString(),
          ":source": "website",
        },
        "attribute_not_exists(#PK)",
      );
    } catch (e) {
      if (e?.name !== "ConditionalCheckFailedException") throw e;
    }
  }
}

// The request body as an object, or null if it isn't one.
function parse(rawBody) {
  try {
    const body = JSON.parse(rawBody);
    return body && typeof body === "object" && !Array.isArray(body)
      ? body
      : null;
  } catch {
    return null;
  }
}

function response(statusCode, body) {
  return {
    statusCode,
    body: JSON.stringify(body),
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
    },
  };
}

module.exports = JoinWaitlist;
