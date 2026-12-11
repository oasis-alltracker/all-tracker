const { getCurrentSeasonID } = require("../../utils/currentSeason");
const { buildUpdate } = require("../../utils/updateExpression");
const {
  isDateStamp,
  isShortLine,
  isBlank,
} = require("../../utils/validation");

const MAX_INTENTION_LENGTH = 40;
// Journal entries the season points to. null clears one.
const ENTRY_FIELDS = ["baselineEntryId", "closeEntryId"];

function isEntryID(value) {
  return typeof value === "string" && /^\d{8}-.+/.test(value);
}

// { intention, intentionConfirmedAt, baselineEntryId, closeEntryId }, any subset:
//   intention             the user's line; null or blank clears it
//   intentionConfirmedAt  the app day it was set, edited, cleared or confirmed.
//                         Required with intention; on its own it's a confirm,
//                         which doesn't need an intention to exist
function isValidSeasonUpdate(body) {
  const sent = (field) => body?.[field] !== undefined;

  if (
    !["intention", "intentionConfirmedAt", ...ENTRY_FIELDS].some(sent) ||
    (sent("intentionConfirmedAt") && !isDateStamp(body.intentionConfirmedAt))
  ) {
    return false;
  }
  if (
    sent("intention") &&
    (!sent("intentionConfirmedAt") ||
      (body.intention !== null &&
        !isShortLine(body.intention, MAX_INTENTION_LENGTH)))
  ) {
    return false;
  }
  return ENTRY_FIELDS.every(
    (field) => !sent(field) || body[field] === null || isEntryID(body[field]),
  );
}

class UpdateSeason {
  constructor(db) {
    this.DB = db;
  }

  async updateSeason(user, seasonID, body) {
    if (!isValidSeasonUpdate(body)) {
      return this.response(400, "Invalid season update");
    }

    try {
      const season = await this.getSeason(user.email, seasonID);
      if (!season) {
        return this.response(400, "Season not found");
      }

      await this.updateEntry(user.email, season, body);
      if (body.intentionConfirmedAt !== undefined) {
        await this.updateCurrentSeasonCopy(user.email, seasonID, body);
      }

      return this.response(200);
    } catch (e) {
      console.log(e);
      if (e?.name === "ConditionalCheckFailedException") {
        return this.response(400, "Season not found");
      }
      return this.response(500, "Request failed");
    }
  }

  async getSeason(email, seasonID) {
    // Consistent, since the app may have created this season a moment ago.
    const response = await this.DB.getItem(
      { PK: `${email}-season`, SK: seasonID },
      true,
    );
    return response?.Item;
  }

  // What the body changes about the intention, as stored on a row.
  intentionFields(body) {
    const fields = {};
    if (body.intention !== undefined) {
      fields.intention = isBlank(body.intention) ? null : body.intention.trim();
    }
    if (body.intentionConfirmedAt !== undefined) {
      fields.intentionConfirmedAt = body.intentionConfirmedAt;
    }
    return fields;
  }

  async updateEntry(email, season, body) {
    const key = { PK: `${email}-season`, SK: season.SK };
    const fields = this.intentionFields(body);
    ENTRY_FIELDS.forEach((field) => {
      if (body[field] !== undefined) {
        fields[field] = body[field];
      }
    });

    let { expression, names, values } = buildUpdate(fields);

    // Every version is kept with its day, so the season close can show the
    // first one. Clearing keeps the history; saving the same line again
    // (including a retried request) doesn't add to it.
    if (fields.intention && fields.intention !== season.intention) {
      expression = expression.replace(
        "SET ",
        "SET #intentionHistory = list_append(if_not_exists(#intentionHistory, :emptyList), :version), ",
      );
      names["#intentionHistory"] = "intentionHistory";
      values[":emptyList"] = [];
      values[":version"] = [
        { text: fields.intention, setAt: body.intentionConfirmedAt },
      ];
    }

    await this.DB.updateItem(
      expression,
      key,
      names,
      values,
      "attribute_exists(PK)",
    );
  }

  // The user row carries a copy of the current season's intention so GET v1/user
  // has it at app load. Editing a past season leaves it alone.
  async updateCurrentSeasonCopy(email, seasonID, body) {
    if ((await getCurrentSeasonID(this.DB, email)) !== seasonID) {
      return;
    }

    const key = { PK: `${email}`, SK: `${email}` };
    const { expression, names, values } = buildUpdate({
      ...this.intentionFields(body),
      seasonID, // fills it in for accounts that don't have it yet
    });
    // Guards against a new season starting between the check and this write.
    const condition =
      "attribute_exists(PK) AND (attribute_not_exists(#seasonID) OR #seasonID = :seasonID)";

    try {
      await this.DB.updateItem(expression, key, names, values, condition);
    } catch (e) {
      if (e?.name !== "ConditionalCheckFailedException") {
        throw e;
      }
    }
  }

  response(statusCode, message) {
    return {
      statusCode,
      ...(message && { body: JSON.stringify(message) }),
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Credentials": true,
      },
    };
  }
}
module.exports = UpdateSeason;
