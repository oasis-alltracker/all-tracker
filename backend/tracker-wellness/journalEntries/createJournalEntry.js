const { v1: uuidv1 } = require("uuid");
const { SEASONS } = require("../../userInfo/seasons/createSeason");

const {
  isDateStamp,
  isShortLine,
  isBlank,
} = require("../../utils/validation");

// Every type is open writing: one prompt (optional) and free text in bodyText.
const ENTRY_TYPES = [
  "guided_prompt",
  "dream",
  "free_write",
  "morning_checkin",
  "evening_reflection",
];

// "What's one thing for today?": one optional line on the morning check-in,
// which may hold only that line and no bodyText.
const ONE_THING_ENTRY_TYPE = "morning_checkin";
const MAX_ONE_THING_LENGTH = 60;

function isValidOneThing(oneThing) {
  return oneThing === null || isShortLine(oneThing, MAX_ONE_THING_LENGTH);
}

function isValidJournalEntry(body) {
  if (
    !SEASONS.includes(body?.season) ||
    !isDateStamp(body.dateStamp) ||
    !ENTRY_TYPES.includes(body.entryType) ||
    body.responses !== undefined // the old question sets
  ) {
    return false;
  }
  if (body.entryType !== ONE_THING_ENTRY_TYPE) {
    return !isBlank(body.bodyText) && body.oneThing === undefined;
  }
  return (
    (body.bodyText === undefined || typeof body.bodyText === "string") &&
    (body.oneThing === undefined || isValidOneThing(body.oneThing)) &&
    !(isBlank(body.bodyText) && isBlank(body.oneThing))
  );
}

class CreateJournalEntry {
  constructor(db) {
    this.DB = db;
  }

  async createJournalEntry(user, body) {
    if (!isValidJournalEntry(body)) {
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
      const response = await this.createEntry(user.email, body);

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

  async createEntry(email, journalEntry) {
    const journalEntryID = uuidv1();

    const data = {
      PK: `${email}-journalEntry`,
      SK: `${journalEntry.dateStamp}-${journalEntryID}`,
      entryType: journalEntry.entryType,
      season: journalEntry.season,
      time: journalEntry.time ?? null,
      createdAt: new Date().toISOString(),
    };

    data.promptText = journalEntry.promptText ?? null;
    data.bodyText = journalEntry.bodyText ?? "";
    if (journalEntry.entryType === ONE_THING_ENTRY_TYPE) {
      data.oneThing = isBlank(journalEntry.oneThing)
        ? null
        : journalEntry.oneThing.trim();
    }

    await this.DB.putItem(data);
    return { ID: data.SK };
  }
}
module.exports = CreateJournalEntry;
module.exports.ENTRY_TYPES = ENTRY_TYPES;
module.exports.ONE_THING_ENTRY_TYPE = ONE_THING_ENTRY_TYPE;
module.exports.isValidOneThing = isValidOneThing;
