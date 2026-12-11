const { ONE_THING_ENTRY_TYPE, isValidOneThing } = require("./createJournalEntry");
const { isBlank } = require("../../utils/validation");

class UpdateJournalEntry {
  constructor(db) {
    this.DB = db;
  }

  async updateJournalEntry(user, journalEntryID, body) {
    const { bodyText, oneThing } = body ?? {};
    if (
      (bodyText === undefined && oneThing === undefined) ||
      (bodyText !== undefined && typeof bodyText !== "string") ||
      (oneThing !== undefined && !isValidOneThing(oneThing))
    ) {
      return {
        statusCode: 400,
        body: JSON.stringify("Invalid journal entry"),
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true,
        },
      };
    }

    try {
      // Writing some bodyText is fine on any entry. Anything else (the one
      // thing, or emptying bodyText) is only for a morning check-in that still
      // has something in it afterwards.
      if (oneThing !== undefined || isBlank(bodyText)) {
        const entry = await this.getEntry(user.email, journalEntryID);
        if (
          entry?.entryType !== ONE_THING_ENTRY_TYPE ||
          (isBlank(bodyText ?? entry.bodyText) &&
            isBlank(oneThing === undefined ? entry.oneThing : oneThing))
        ) {
          return {
            statusCode: 400,
            body: JSON.stringify("Invalid journal entry"),
            headers: {
              "Access-Control-Allow-Origin": "*",
              "Access-Control-Allow-Credentials": true,
            },
          };
        }
      }
      await this.updateEntry(user.email, journalEntryID, body);

      return {
        statusCode: 200,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true,
        },
      };
    } catch (e) {
      console.log(e);
      if (e?.name === "ConditionalCheckFailedException") {
        return {
          statusCode: 400,
          body: JSON.stringify("Entry not found or not editable"),
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Credentials": true,
          },
        };
      }
      return {
        statusCode: 500,
        body: JSON.stringify("Request failed"),
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true,
        },
      };
    }
  }

  async getEntry(email, journalEntryID) {
    const response = await this.DB.getItem({
      PK: `${email}-journalEntry`,
      SK: journalEntryID,
    });
    return response?.Item;
  }

  // Only the text is editable; type, season and prompt describe the moment it
  // was written. Old question sets (with responses) are fixed.
  async updateEntry(email, journalEntryID, journalEntry) {
    const key = { PK: `${email}-journalEntry`, SK: journalEntryID };
    const sets = [];
    const names = { "#responses": "responses" };
    const values = {};
    if (journalEntry.bodyText !== undefined) {
      sets.push("#bodyText = :bodyText");
      names["#bodyText"] = "bodyText";
      values[":bodyText"] = journalEntry.bodyText;
    }
    if (journalEntry.oneThing !== undefined) {
      sets.push("#oneThing = :oneThing");
      names["#oneThing"] = "oneThing";
      values[":oneThing"] = isBlank(journalEntry.oneThing)
        ? null
        : journalEntry.oneThing.trim();
    }
    const expression = `SET ${sets.join(", ")}`;
    const condition = "attribute_exists(PK) AND attribute_not_exists(#responses)";
    await this.DB.updateItem(expression, key, names, values, condition);
  }
}
module.exports = UpdateJournalEntry;
