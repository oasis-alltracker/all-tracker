const { v1: uuidv1 } = require("uuid");
const { SEASONS } = require("../../userInfo/seasons/createSeason");
const { isValidEmoji } = require("../../utils/habitEmoji");
const { isValidLinkedEntryType } = require("../../utils/habitLinks");

class CreateHabit {
  constructor(db) {
    this.DB = db;
  }

  async createHabit(user, body) {
    try {
      const response = await this.create(user.email, body);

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

  async create(email, habit) {
    const habitID = uuidv1();

    const data = {
      PK: `${email}-habit`,
      SK: `${habitID}`,
      name: habit.name,
      isPositive: habit.isPositive,
      threshold: habit.threshold,
      pngURL: habit.pngURL,
      status: "active",
      history: [],
      // A UTC timestamp, which can fall on a different day than the user's. For
      // the day a habit started, use its first "active" history event and only
      // fall back to this.
      createdAt: new Date().toISOString(),
    };

    // The relaunch app sends an emoji icon; legacy habits only have pngURL.
    if (isValidEmoji(habit.emoji)) {
      data.emoji = habit.emoji.trim();
    }
    // Relaunch: habits that tick themselves off from another entry (e.g. a
    // "Journal" habit when a journal entry is saved). Unknown values are ignored.
    if (isValidLinkedEntryType(habit.linkedEntryType)) {
      data.linkedEntryType = habit.linkedEntryType;
    }
    // The relaunch app sends the season and day the habit starts in; the legacy
    // app doesn't, and its habits start with an empty history.
    if (SEASONS.includes(habit.season) && /^\d{8}$/.test(habit.dateStamp)) {
      data.history.push({
        status: "active",
        season: habit.season,
        dateStamp: habit.dateStamp,
      });
    }

    await this.DB.putItem(data);
    return { ID: data.SK };
  }
}
module.exports = CreateHabit;
