const CreateJournalEntry = require("../../tracker-wellness/journalEntries/createJournalEntry");
const GetJournalEntries = require("../../tracker-wellness/journalEntries/getJournalEntries");
const UpdateJournalEntry = require("../../tracker-wellness/journalEntries/updateJournalEntry");
const DeleteJournalEntry = require("../../tracker-wellness/journalEntries/deleteJournalEntry");

const { assertValidUpdates } = require("../helpers");

function mockDB() {
  return {
    putItem: jest.fn().mockResolvedValue({}),
    updateItem: jest.fn().mockResolvedValue(),
    deleteItem: jest.fn().mockResolvedValue({}),
    queryItem: jest.fn().mockResolvedValue({ Items: [] }),
    queryAllItems: jest.fn().mockResolvedValue([]),
    getItem: jest.fn().mockResolvedValue({ Item: { entryType: "free_write" } }),
  };
}

// Returns the given items for whichever partition is queried.
function mockDBWithPartitions(partitions) {
  const db = mockDB();
  db.queryItem.mockImplementation(async (expression, names, values) => ({
    Items: partitions[values[":pk"]] ?? [],
  }));
  return db;
}

const user = { email: "test@example.com" };
const openEntry = {
  entryType: "guided_prompt",
  season: "building",
  promptText: "Who are you building toward?",
  bodyText: "Someone steady.",
  time: "21:30",
  dateStamp: "20261113",
};
const morningEntry = {
  entryType: "morning_checkin",
  season: "building",
  oneThing: "Call Mom",
  bodyText: "Slept well.",
  time: "07:15",
  dateStamp: "20261113",
};
const questionSet = [
  { question: "Question one?", answer: "Answer one." },
  { question: "Question two?", answer: "" },
];

describe("createJournalEntry", () => {
  it("writes an open-writing entry keyed by dateStamp", async () => {
    const db = mockDB();
    const response = await new CreateJournalEntry(db).createJournalEntry(
      user,
      openEntry,
    );

    expect(response.statusCode).toBe(200);
    const row = db.putItem.mock.calls[0][0];
    expect(row.PK).toBe("test@example.com-journalEntry");
    expect(row.SK).toMatch(/^20261113-/);
    expect(row).toMatchObject({
      entryType: "guided_prompt",
      season: "building",
      promptText: "Who are you building toward?",
      bodyText: "Someone steady.",
      time: "21:30",
    });
    expect(row.responses).toBeUndefined();
    expect(row.createdAt).toEqual(expect.any(String));
    expect(JSON.parse(response.body)).toEqual({ ID: row.SK });
  });

  it("stores null for missing optional promptText and time", async () => {
    const db = mockDB();
    const { promptText, time, ...freeWrite } = openEntry;
    await new CreateJournalEntry(db).createJournalEntry(user, {
      ...freeWrite,
      entryType: "free_write",
    });

    const row = db.putItem.mock.calls[0][0];
    expect(row.promptText).toBeNull();
    expect(row.time).toBeNull();
  });

  it("writes a morning check-in with its one thing", async () => {
    const db = mockDB();
    const response = await new CreateJournalEntry(db).createJournalEntry(user, {
      ...morningEntry,
      oneThing: "  Call Mom ",
    });

    expect(response.statusCode).toBe(200);
    expect(db.putItem.mock.calls[0][0]).toMatchObject({
      entryType: "morning_checkin",
      oneThing: "Call Mom",
      bodyText: "Slept well.",
      promptText: null,
    });
  });

  it.each([
    ["only the one thing", { bodyText: undefined }, "Call Mom", ""],
    ["only the one thing, blank text", { bodyText: " " }, "Call Mom", " "],
    ["only text", { oneThing: undefined }, null, "Slept well."],
    ["only text, null one thing", { oneThing: null }, null, "Slept well."],
    ["only text, blank one thing", { oneThing: " " }, null, "Slept well."],
    ["60 characters", { oneThing: "a".repeat(60) }, "a".repeat(60), "Slept well."],
  ])("accepts a morning check-in: %s", async (label, change, oneThing, bodyText) => {
    const db = mockDB();
    const response = await new CreateJournalEntry(db).createJournalEntry(user, {
      ...morningEntry,
      ...change,
    });

    expect(response.statusCode).toBe(200);
    const row = db.putItem.mock.calls[0][0];
    expect(row.oneThing).toBe(oneThing);
    expect(row.bodyText).toBe(bodyText);
  });

  it("writes an evening reflection as open writing", async () => {
    const db = mockDB();
    const response = await new CreateJournalEntry(db).createJournalEntry(user, {
      ...openEntry,
      entryType: "evening_reflection",
    });

    expect(response.statusCode).toBe(200);
    const row = db.putItem.mock.calls[0][0];
    expect(row.bodyText).toBe("Someone steady.");
    expect(row).not.toHaveProperty("oneThing");
  });

  it.each([
    ["unknown entryType", { ...openEntry, entryType: "mood" }],
    ["unknown season", { ...openEntry, season: "winter" }],
    ["bad dateStamp", { ...openEntry, dateStamp: "2026-11-13" }],
    ["blank bodyText", { ...openEntry, bodyText: "   " }],
    ["missing bodyText", { ...openEntry, bodyText: undefined }],
    ["open entry with responses", { ...openEntry, responses: questionSet }],
    ["old morning question set", { ...morningEntry, responses: questionSet }],
    [
      "old evening question set",
      {
        ...openEntry,
        entryType: "evening_reflection",
        bodyText: undefined,
        responses: questionSet,
      },
    ],
    ["evening without text", { ...openEntry, entryType: "evening_reflection", bodyText: "" }],
    ["evening with a one thing", { ...openEntry, entryType: "evening_reflection", oneThing: "x" }],
    ["guided prompt with a one thing", { ...openEntry, oneThing: "x" }],
    ["empty morning", { ...morningEntry, bodyText: "", oneThing: " " }],
    ["morning with nothing", { ...morningEntry, bodyText: undefined, oneThing: undefined }],
    ["61 characters", { ...morningEntry, oneThing: "a".repeat(61) }],
    ["two-line one thing", { ...morningEntry, oneThing: "Call Mom\nCall Dad" }],
    ["non-string one thing", { ...morningEntry, oneThing: 5 }],
    ["non-string morning text", { ...morningEntry, bodyText: 5 }],
    ["null body", null],
  ])("rejects %s with 400 and writes nothing", async (label, body) => {
    const db = mockDB();
    const response = await new CreateJournalEntry(db).createJournalEntry(
      user,
      body,
    );

    expect(response.statusCode).toBe(400);
    expect(db.putItem).not.toHaveBeenCalled();
  });
});

describe("getJournalEntries", () => {
  it("queries one day across journal and legacy partitions", async () => {
    const db = mockDB();
    await new GetJournalEntries(db).getJournalEntries(user, {
      dateStamp: "20261113",
    });

    const pks = db.queryItem.mock.calls.map(([, , values]) => values[":pk"]);
    expect(pks).toEqual([
      "test@example.com-journalEntry",
      "test@example.com-wellnessReport",
      "test@example.com-sleepReport",
    ]);
    db.queryItem.mock.calls.forEach(([expression, , values]) => {
      expect(expression).toBe("#pk = :pk AND begins_with(#sk, :sk)");
      expect(values[":sk"]).toBe("20261113-");
    });
  });

  it("includes entries written on endDate in a range", async () => {
    const db = mockDB();
    await new GetJournalEntries(db).getJournalEntries(user, {
      startDate: "20261101",
      endDate: "20261130",
    });

    const [, , values] = db.queryItem.mock.calls[0];
    expect(values[":startDate"]).toBe("20261101");
    expect("20261130-abc" <= values[":endDate"]).toBe(true);
    expect("20261201-abc" <= values[":endDate"]).toBe(false);
  });

  it("merges legacy diary text read-only, skips reports without it, and sorts by SK", async () => {
    const db = mockDBWithPartitions({
      "test@example.com-journalEntry": [
        { SK: "20261110-j1", entryType: "free_write", bodyText: "New." },
      ],
      "test@example.com-wellnessReport": [
        {
          PK: "test@example.com-wellnessReport",
          SK: "20261105-w1",
          mood: "neutral",
          title: "Tuesday",
          journal: "Old diary.",
        },
        { SK: "20261106-w2", mood: "neutral", journal: "  " },
        { SK: "20261107-w3", mood: "neutral" },
      ],
      "test@example.com-sleepReport": [
        {
          PK: "test@example.com-sleepReport",
          SK: "20261112-s1",
          rating: 7,
          journal: "Slept badly.",
        },
      ],
    });

    const response = await new GetJournalEntries(db).getJournalEntries(user, {
      startDate: "20261101",
      endDate: "20261130",
    });

    expect(JSON.parse(response.body)).toEqual([
      {
        PK: "test@example.com-wellnessReport",
        SK: "20261105-w1",
        entryType: "wellness_report",
        title: "Tuesday",
        bodyText: "Old diary.",
        isLegacy: true,
      },
      { SK: "20261110-j1", entryType: "free_write", bodyText: "New." },
      {
        PK: "test@example.com-sleepReport",
        SK: "20261112-s1",
        entryType: "sleep_report",
        title: null,
        bodyText: "Slept badly.",
        isLegacy: true,
      },
    ]);
  });

  it("returns 500 without query parameters", async () => {
    const db = mockDB();
    const response = await new GetJournalEntries(db).getJournalEntries(
      user,
      null,
    );

    expect(response.statusCode).toBe(500);
  });
});

describe("updateJournalEntry", () => {
  it("updates only bodyText on an existing open-writing entry", async () => {
    const db = mockDB();
    const response = await new UpdateJournalEntry(db).updateJournalEntry(
      user,
      "20261113-abc",
      { bodyText: "Edited.", season: "restoring" },
    );

    expect(response.statusCode).toBe(200);
    expect(db.updateItem).toHaveBeenCalledWith(
      "SET #bodyText = :bodyText",
      { PK: "test@example.com-journalEntry", SK: "20261113-abc" },
      { "#bodyText": "bodyText", "#responses": "responses" },
      { ":bodyText": "Edited." },
      "attribute_exists(PK) AND attribute_not_exists(#responses)",
    );
  });

  it("returns 400 when the entry is missing or is a question set", async () => {
    const db = mockDB();
    const error = new Error("The conditional request failed");
    error.name = "ConditionalCheckFailedException";
    db.updateItem.mockRejectedValue(error);

    const response = await new UpdateJournalEntry(db).updateJournalEntry(
      user,
      "20261113-abc",
      { bodyText: "Edited." },
    );

    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body)).toBe("Entry not found or not editable");
  });

  it("rejects empty bodyText with 400", async () => {
    const db = mockDB();
    const response = await new UpdateJournalEntry(db).updateJournalEntry(
      user,
      "20261113-abc",
      { bodyText: "" },
    );

    expect(response.statusCode).toBe(400);
    expect(db.updateItem).not.toHaveBeenCalled();
  });
});

describe("updateJournalEntry: morning check-ins", () => {
  // entry: what's saved now. Returns the response and what was written.
  async function edit(entry, body) {
    const db = mockDB();
    db.getItem.mockResolvedValue({ Item: entry });
    const response = await new UpdateJournalEntry(db).updateJournalEntry(
      user,
      "20261113-abc",
      body,
    );
    assertValidUpdates(db);
    return {
      statusCode: response.statusCode,
      values: db.updateItem.mock.calls[0]?.[3],
      condition: db.updateItem.mock.calls[0]?.[4],
    };
  }
  const full = {
    entryType: "morning_checkin",
    oneThing: "Call Mom",
    bodyText: "Slept well.",
  };
  const onlyOneThing = { ...full, bodyText: "" };
  const onlyText = { ...full, oneThing: null };

  it.each([
    ["both lines", full, { oneThing: " Call Dad ", bodyText: "New." }, { ":oneThing": "Call Dad", ":bodyText": "New." }],
    ["the one thing alone", full, { oneThing: "Call Dad" }, { ":oneThing": "Call Dad" }],
    ["the text alone", full, { bodyText: "New." }, { ":bodyText": "New." }],
    ["the one thing when that's all there is", onlyOneThing, { oneThing: "Call Dad" }, { ":oneThing": "Call Dad" }],
    ["adding text to a one thing", onlyOneThing, { bodyText: "New." }, { ":bodyText": "New." }],
    ["adding a one thing to text", onlyText, { oneThing: "Call Dad" }, { ":oneThing": "Call Dad" }],
    ["emptying the text, keeping the one thing", full, { bodyText: "" }, { ":bodyText": "" }],
    ["clearing the one thing, keeping the text", full, { oneThing: null }, { ":oneThing": null }],
    ["blanking the one thing, keeping the text", full, { oneThing: " " }, { ":oneThing": null }],
    ["swapping one for the other", onlyOneThing, { oneThing: null, bodyText: "New." }, { ":oneThing": null, ":bodyText": "New." }],
  ])("allows %s", async (label, entry, body, values) => {
    const result = await edit(entry, body);

    expect(result.statusCode).toBe(200);
    expect(result.values).toEqual(values);
    expect(result.condition).toBe(
      "attribute_exists(PK) AND attribute_not_exists(#responses)",
    );
  });

  it.each([
    ["emptying both at once", full, { oneThing: "", bodyText: "" }],
    ["emptying the only text", onlyText, { bodyText: " " }],
    ["clearing the only one thing", onlyOneThing, { oneThing: null }],
    ["61 characters", full, { oneThing: "a".repeat(61) }],
    ["two lines", full, { oneThing: "Call\nMom" }],
    ["non-string text", full, { bodyText: 5 }],
    ["an empty edit", full, {}],
    ["a null body", full, null],
    ["a one thing on another type", { entryType: "evening_reflection", bodyText: "x" }, { oneThing: "Call Mom" }],
    ["emptying another type", { entryType: "evening_reflection", bodyText: "x" }, { bodyText: "" }],
    ["a missing entry", undefined, { oneThing: "Call Mom" }],
  ])("rejects %s with 400 and writes nothing", async (label, entry, body) => {
    const result = await edit(entry, body);

    expect(result.statusCode).toBe(400);
    expect(result.values).toBeUndefined();
  });
});

describe("deleteJournalEntry", () => {
  it("deletes by key", async () => {
    const db = mockDB();
    const response = await new DeleteJournalEntry(db).deleteJournalEntry(
      user,
      "20261113-abc",
    );

    expect(response.statusCode).toBe(200);
    expect(db.deleteItem).toHaveBeenCalledWith({
      PK: "test@example.com-journalEntry",
      SK: "20261113-abc",
    });
  });

  const seasons = [
    { SK: "20261001-s1", baselineEntryId: "20261001-other" },
    { SK: "20261113-s2", baselineEntryId: "20261113-abc", closeEntryId: "20261113-abc" },
    { SK: "20261120-s3" },
  ];

  it("clears any season pointing to the entry, and only those", async () => {
    const db = mockDB();
    db.queryAllItems.mockResolvedValue(seasons);
    await new DeleteJournalEntry(db).deleteJournalEntry(user, "20261113-abc");

    expect(db.updateItem).toHaveBeenCalledTimes(1);
    const [expression, key] = db.updateItem.mock.calls[0];
    expect(key).toEqual({ PK: "test@example.com-season", SK: "20261113-s2" });
    expect(expression).toBe("REMOVE #baselineEntryId, #closeEntryId");
    assertValidUpdates(db);
  });

  it("still reports success if clearing the pointer fails", async () => {
    const log = jest.spyOn(console, "log").mockImplementation(() => {});
    const db = mockDB();
    db.queryAllItems.mockResolvedValue(seasons);
    db.updateItem.mockRejectedValue(new Error("down"));
    const response = await new DeleteJournalEntry(db).deleteJournalEntry(
      user,
      "20261113-abc",
    );

    expect(response.statusCode).toBe(200);
    log.mockRestore();
  });
});
