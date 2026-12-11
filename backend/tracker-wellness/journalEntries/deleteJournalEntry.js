const { buildUpdate } = require("../../utils/updateExpression");

class DeleteJournalEntry {
  constructor(db) {
    this.DB = db;
  }

  async deleteJournalEntry(user, journalEntryID) {
    try {
      await this.deleteEntry(user.email, journalEntryID);
      await this.clearSeasonPointers(user.email, journalEntryID);

      return {
        statusCode: 200,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true,
        },
      };
    } catch (e) {
      console.log(e);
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

  async deleteEntry(email, journalEntryID) {
    const key = { PK: `${email}-journalEntry`, SK: journalEntryID };
    await this.DB.deleteItem(key);
  }

  // A season can point to the entry it opened or closed with. The entry is
  // already gone, so a failure here is logged rather than reported.
  async clearSeasonPointers(email, journalEntryID) {
    try {
      const seasons = await this.DB.queryAllItems(
        "#pk = :pk",
        { "#pk": "PK" },
        { ":pk": `${email}-season` },
      );
      for (const season of seasons) {
        const cleared = {};
        ["baselineEntryId", "closeEntryId"].forEach((field) => {
          if (season[field] === journalEntryID) {
            cleared[field] = null;
          }
        });
        if (Object.keys(cleared).length > 0) {
          const { expression, names, values } = buildUpdate(cleared);
          await this.DB.updateItem(
            expression,
            { PK: `${email}-season`, SK: season.SK },
            names,
            values,
            "attribute_exists(PK)",
          );
        }
      }
    } catch (e) {
      console.log(e);
    }
  }
}
module.exports = DeleteJournalEntry;
