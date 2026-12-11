const { v1: uuidv1 } = require("uuid");
const { getCurrentSeasonID } = require("../../utils/currentSeason");

const SEASONS = [
  "building",
  "leveling_up",
  "flowing",
  "understanding",
  "restoring",
];

class CreateSeason {
  constructor(db) {
    this.DB = db;
  }

  async createSeason(user, body) {
    if (!SEASONS.includes(body?.season) || !/^\d{8}$/.test(body?.dateStamp)) {
      return {
        statusCode: 400,
        body: JSON.stringify("Invalid season or dateStamp"),
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Credentials": true,
        },
      };
    }

    try {
      // Ended first, so a failure part way can simply be retried.
      await this.endPreviousSeason(user.email, body);
      const response = await this.createEntry(user.email, body);
      await this.updateCurrentSeason(user.email, body, response.ID);

      return {
        statusCode: 200,
        body: JSON.stringify(response),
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

  // A season ends on the day the next one starts.
  async endPreviousSeason(email, season) {
    const previousID = await getCurrentSeasonID(this.DB, email);
    if (!previousID) {
      return;
    }
    const key = { PK: `${email}-season`, SK: previousID };
    const names = { "#endedAt": "endedAt" };
    const values = { ":endedAt": season.dateStamp };
    try {
      await this.DB.updateItem(
        "SET #endedAt = :endedAt",
        key,
        names,
        values,
        "attribute_exists(PK)",
      );
    } catch (e) {
      // A missing row has nothing to end.
      if (e?.name !== "ConditionalCheckFailedException") {
        throw e;
      }
    }
  }

  // One history row per season. updateSeason fills in the rest as it goes.
  async createEntry(email, season) {
    const seasonID = uuidv1();

    const data = {
      PK: `${email}-season`,
      SK: `${season.dateStamp}-${seasonID}`,
      season: season.season,
      createdAt: new Date().toISOString(),
    };

    await this.DB.putItem(data);
    return {
      ID: data.SK,
      season: data.season,
      seasonStartedAt: season.dateStamp,
    };
  }

  // Current season is copied onto the user row so GET v1/user has it at app load.
  // Its intention is copied there too (updateSeason), so a new season clears it.
  async updateCurrentSeason(email, season, seasonID) {
    const key = { PK: `${email}`, SK: `${email}` };
    const expression =
      "SET #season = :season, #seasonStartedAt = :seasonStartedAt, #seasonID = :seasonID REMOVE #intention, #intentionConfirmedAt";
    const names = {
      "#season": "season",
      "#seasonStartedAt": "seasonStartedAt",
      "#seasonID": "seasonID",
      "#intention": "intention",
      "#intentionConfirmedAt": "intentionConfirmedAt",
    };
    const values = {
      ":season": season.season,
      ":seasonStartedAt": season.dateStamp,
      ":seasonID": seasonID,
    };
    const condition = "attribute_exists(PK)";
    await this.DB.updateItem(expression, key, names, values, condition);
  }
}
module.exports = CreateSeason;
module.exports.SEASONS = SEASONS;
