const CreateSeason = require("../../userInfo/seasons/createSeason");
const UpdateSeason = require("../../userInfo/seasons/updateSeason");
const { assertValidUpdates, conditionFailed } = require("../helpers");

const email = "test@example.com";
const user = { email };
const userKey = { PK: email, SK: email };
const seasonKey = (SK) => ({ PK: `${email}-season`, SK });

const CURRENT = "20261201-current";
const OLD = "20260901-old";

// userRow is the user's own row; seasons are their season rows, in SK order
// like a real query.
function mockDB({ userRow = { seasonID: CURRENT }, seasons } = {}) {
  const rows = seasons ?? [
    { SK: OLD, season: "flowing", createdAt: "2026-09-01T15:00:00.000Z" },
    { SK: CURRENT, season: "building", createdAt: "2026-12-01T15:00:00.000Z" },
  ];
  return {
    putItem: jest.fn().mockResolvedValue({}),
    updateItem: jest.fn().mockResolvedValue(),
    queryAllItems: jest
      .fn()
      .mockResolvedValue([...rows].sort((a, b) => (a.SK < b.SK ? -1 : 1))),
    getItem: jest.fn().mockImplementation(async ({ PK, SK }) => ({
      Item: PK === email ? userRow : rows.find((row) => row.SK === SK),
    })),
  };
}

// The updates made to the user's row or a season's row.
const updatesTo = (db, key) =>
  db.updateItem.mock.calls.filter(
    ([, k]) => k.PK === key.PK && k.SK === key.SK,
  );

afterEach(() => jest.restoreAllMocks());
beforeEach(() => jest.spyOn(console, "log").mockImplementation(() => {}));

const update = (db, seasonID, body) =>
  new UpdateSeason(db).updateSeason(user, seasonID, body);

describe("updateSeason: intention", () => {
  it("saves the line, its version and the app's own day", async () => {
    const db = mockDB();
    const response = await update(db, CURRENT, {
      intention: "  Steadier mornings ",
      intentionConfirmedAt: "20261210",
    });

    expect(response.statusCode).toBe(200);
    const [[expression, , , values, condition]] = updatesTo(
      db,
      seasonKey(CURRENT),
    );
    expect(expression).toBe(
      "SET #intentionHistory = list_append(if_not_exists(#intentionHistory, :emptyList), :version), #intention = :intention, #intentionConfirmedAt = :intentionConfirmedAt",
    );
    expect(values).toEqual({
      ":emptyList": [],
      ":version": [{ text: "Steadier mornings", setAt: "20261210" }],
      ":intention": "Steadier mornings",
      ":intentionConfirmedAt": "20261210",
    });
    expect(condition).toBe("attribute_exists(PK)");
    assertValidUpdates(db);
  });

  it("doesn't add a version when the line hasn't changed", async () => {
    const db = mockDB({
      seasons: [{ SK: CURRENT, intention: "Rest without guilt" }],
    });
    await update(db, CURRENT, {
      intention: "Rest without guilt",
      intentionConfirmedAt: "20261210",
    });

    const [[expression, , , values]] = updatesTo(db, seasonKey(CURRENT));
    expect(expression).not.toContain("intentionHistory");
    expect(values[":intentionConfirmedAt"]).toBe("20261210");
    assertValidUpdates(db);
  });

  it.each([[null], [""], ["   "]])(
    "clears it with %j, keeping the history",
    async (intention) => {
      const db = mockDB({ seasons: [{ SK: CURRENT, intention: "Clarity" }] });
      const response = await update(db, CURRENT, {
        intention,
        intentionConfirmedAt: "20261210",
      });

      expect(response.statusCode).toBe(200);
      // Off the season, and off the user row so the seasonal greeting returns.
      [seasonKey(CURRENT), userKey].forEach((key) => {
        const [[expression]] = updatesTo(db, key);
        expect(expression).toContain("REMOVE #intention");
        expect(expression).not.toContain("intentionHistory");
      });
      assertValidUpdates(db);
    },
  );

  it("keeps a new version when a cleared line is set again", async () => {
    const db = mockDB({ seasons: [{ SK: CURRENT }] }); // cleared
    await update(db, CURRENT, {
      intention: "Clarity",
      intentionConfirmedAt: "20261211",
    });

    const [[, , , values]] = updatesTo(db, seasonKey(CURRENT));
    expect(values[":version"]).toEqual([{ text: "Clarity", setAt: "20261211" }]);
  });

  it("confirms without an intention", async () => {
    const db = mockDB();
    const response = await update(db, CURRENT, {
      intentionConfirmedAt: "20261210",
    });

    expect(response.statusCode).toBe(200);
    const [[expression, , , values]] = updatesTo(db, seasonKey(CURRENT));
    expect(expression).toBe(
      "SET #intentionConfirmedAt = :intentionConfirmedAt",
    );
    expect(values).toEqual({ ":intentionConfirmedAt": "20261210" });
    assertValidUpdates(db);
  });

  it("allows exactly 40 characters", async () => {
    const response = await update(mockDB(), CURRENT, {
      intention: "a".repeat(40),
      intentionConfirmedAt: "20261210",
    });
    expect(response.statusCode).toBe(200);
  });
});

describe("updateSeason: the copy on the user row", () => {
  it("is updated when the current season's intention is edited", async () => {
    const db = mockDB();
    await update(db, CURRENT, {
      intention: "Clarity",
      intentionConfirmedAt: "20261210",
    });

    const [[expression, , , values, condition]] = updatesTo(db, userKey);
    expect(expression).toBe(
      "SET #intention = :intention, #intentionConfirmedAt = :intentionConfirmedAt, #seasonID = :seasonID",
    );
    expect(values).toEqual({
      ":intention": "Clarity",
      ":intentionConfirmedAt": "20261210",
      ":seasonID": CURRENT,
    });
    expect(condition).toContain("#seasonID = :seasonID");
    assertValidUpdates(db);
  });

  it("is updated when the current season's intention is confirmed", async () => {
    const db = mockDB();
    await update(db, CURRENT, { intentionConfirmedAt: "20261210" });

    const [[expression, , , values]] = updatesTo(db, userKey);
    expect(expression).not.toContain("#intention ");
    expect(values[":intentionConfirmedAt"]).toBe("20261210");
  });

  it.each([
    ["edited", { intention: "Clarity", intentionConfirmedAt: "20261210" }],
    ["cleared", { intention: null, intentionConfirmedAt: "20261210" }],
    ["confirmed", { intentionConfirmedAt: "20261210" }],
  ])("is left alone when an old season is %s", async (label, body) => {
    const db = mockDB();
    const response = await update(db, OLD, body);

    expect(response.statusCode).toBe(200);
    expect(updatesTo(db, seasonKey(OLD))).toHaveLength(1);
    expect(updatesTo(db, userKey)).toHaveLength(0);
  });

  it("is left alone when only the linked entries change", async () => {
    const db = mockDB();
    await update(db, CURRENT, { baselineEntryId: "20261201-entry" });
    expect(updatesTo(db, userKey)).toHaveLength(0);
  });

  it("falls back to the newest season for accounts without a season ID", async () => {
    // Same day, and the newer one sorts first.
    const seasons = [
      { SK: "20261201-aaa", createdAt: "2026-12-01T18:00:00.000Z" },
      { SK: "20261201-zzz", createdAt: "2026-12-01T09:00:00.000Z" },
    ];
    const body = { intentionConfirmedAt: "20261210" };

    const newer = mockDB({ userRow: {}, seasons });
    await update(newer, "20261201-aaa", body);
    const [[, , , values]] = updatesTo(newer, userKey);
    expect(values[":seasonID"]).toBe("20261201-aaa"); // filled in

    const older = mockDB({ userRow: {}, seasons });
    await update(older, "20261201-zzz", body);
    expect(updatesTo(older, userKey)).toHaveLength(0);
  });

  it("still succeeds if a new season starts mid-request", async () => {
    const db = mockDB();
    db.updateItem.mockImplementation(async (expression, key) => {
      if (key.SK === email) throw conditionFailed();
    });
    const response = await update(db, CURRENT, {
      intentionConfirmedAt: "20261210",
    });
    expect(response.statusCode).toBe(200);
  });
});

describe("updateSeason: linked entries", () => {
  it("sets the start and close entries", async () => {
    const db = mockDB();
    await update(db, CURRENT, {
      baselineEntryId: "20261201-start",
      closeEntryId: "20261210-close",
    });

    const [[, , , values]] = updatesTo(db, seasonKey(CURRENT));
    expect(values).toEqual({
      ":baselineEntryId": "20261201-start",
      ":closeEntryId": "20261210-close",
    });
    assertValidUpdates(db);
  });

  it("clears one with null", async () => {
    const db = mockDB();
    await update(db, CURRENT, { baselineEntryId: null });

    const [[expression, , , values]] = updatesTo(db, seasonKey(CURRENT));
    expect(expression).toBe("REMOVE #baselineEntryId");
    expect(values).toBeUndefined();
    assertValidUpdates(db);
  });
});

describe("updateSeason: rejected requests", () => {
  it.each([
    ["null body", null],
    ["empty body", {}],
    ["unknown field only", { season: "flowing" }],
    ["intention without its day", { intention: "Clarity" }],
    [
      "41 characters",
      { intention: "a".repeat(41), intentionConfirmedAt: "20261210" },
    ],
    [
      "two lines",
      { intention: "Clarity\nRest", intentionConfirmedAt: "20261210" },
    ],
    ["a number", { intention: 5, intentionConfirmedAt: "20261210" }],
    [
      "a UTC timestamp",
      { intentionConfirmedAt: "2026-12-10T15:00:00.000Z" },
    ],
    ["a numeric day", { intentionConfirmedAt: 20261210 }],
    ["null day", { intentionConfirmedAt: null }],
    ["bad entry ID", { baselineEntryId: "abc" }],
  ])("rejects %s with 400 and writes nothing", async (label, body) => {
    const db = mockDB();
    const response = await update(db, CURRENT, body);

    expect(response.statusCode).toBe(400);
    expect(db.updateItem).not.toHaveBeenCalled();
  });

  it("returns 400 for a season that doesn't exist", async () => {
    const db = mockDB();
    const response = await update(db, "20200101-none", {
      intentionConfirmedAt: "20261210",
    });
    expect(response.statusCode).toBe(400);
    expect(db.updateItem).not.toHaveBeenCalled();
  });

  it("returns 500 when the database fails", async () => {
    const db = mockDB();
    db.updateItem.mockRejectedValue(new Error("down"));
    const response = await update(db, CURRENT, {
      intentionConfirmedAt: "20261210",
    });
    expect(response.statusCode).toBe(500);
  });
});

describe("createSeason: ending the previous season", () => {
  const body = { season: "restoring", dateStamp: "20261210" };
  const create = (db) => new CreateSeason(db).createSeason(user, body);

  it("ends the season on the user row, on the day the app sent", async () => {
    const db = mockDB();
    const response = await create(db);

    expect(response.statusCode).toBe(200);
    const [[expression, , , values]] = updatesTo(db, seasonKey(CURRENT));
    expect(expression).toBe("SET #endedAt = :endedAt");
    expect(values).toEqual({ ":endedAt": "20261210" });
    expect(updatesTo(db, seasonKey(OLD))).toHaveLength(0);
    assertValidUpdates(db);
  });

  it("picks the right one of two seasons started the same day", async () => {
    // The current one sorts first, so record order would pick the wrong one.
    const db = mockDB({
      userRow: { seasonID: "20261210-aaa" },
      seasons: [
        { SK: "20261210-aaa", createdAt: "2026-12-10T18:00:00.000Z" },
        { SK: "20261210-zzz", createdAt: "2026-12-10T09:00:00.000Z" },
      ],
    });
    await create(db);

    expect(updatesTo(db, seasonKey("20261210-aaa"))).toHaveLength(1);
    expect(updatesTo(db, seasonKey("20261210-zzz"))).toHaveLength(0);
    expect(db.queryAllItems).not.toHaveBeenCalled();
  });

  it("falls back to createdAt for accounts without a season ID", async () => {
    const db = mockDB({
      userRow: {},
      seasons: [
        { SK: "20261210-aaa", createdAt: "2026-12-10T18:00:00.000Z" },
        { SK: "20261210-zzz", createdAt: "2026-12-10T09:00:00.000Z" },
      ],
    });
    await create(db);

    expect(updatesTo(db, seasonKey("20261210-aaa"))).toHaveLength(1);
    expect(updatesTo(db, seasonKey("20261210-zzz"))).toHaveLength(0);
  });

  it("ends nothing for someone's first season", async () => {
    const db = mockDB({ userRow: {}, seasons: [] });
    const response = await create(db);

    expect(response.statusCode).toBe(200);
    expect(db.updateItem).toHaveBeenCalledTimes(1);
    expect(updatesTo(db, userKey)).toHaveLength(1);
  });

  it("carries on if the previous season's row is missing", async () => {
    const db = mockDB();
    db.updateItem.mockImplementation(async (expression, key) => {
      if (key.SK === CURRENT) throw conditionFailed();
    });
    expect((await create(db)).statusCode).toBe(200);
    expect(db.putItem).toHaveBeenCalled();
  });

  it("creates nothing if ending the previous season fails", async () => {
    const db = mockDB();
    db.updateItem.mockRejectedValue(new Error("down"));
    expect((await create(db)).statusCode).toBe(500);
    expect(db.putItem).not.toHaveBeenCalled();
  });
});

describe("consistent reads, for a season created a moment ago", () => {
  const body = { intention: "Clarity", intentionConfirmedAt: "20261210" };

  it("are used to find the season and the user's current season ID", async () => {
    const db = mockDB();
    await update(db, CURRENT, body);

    expect(db.getItem.mock.calls).toEqual([
      [seasonKey(CURRENT), true],
      [userKey, true],
    ]);
  });

  it.each([
    ["updating a season", (db) => update(db, CURRENT, body)],
    [
      "starting a season",
      (db) =>
        new CreateSeason(db).createSeason(user, {
          season: "restoring",
          dateStamp: "20261210",
        }),
    ],
  ])("are used for the createdAt fallback when %s", async (label, run) => {
    const db = mockDB({ userRow: {} });
    await run(db);

    expect(db.getItem).toHaveBeenCalledWith(userKey, true);
    expect(db.queryAllItems).toHaveBeenCalledWith(
      "#pk = :pk",
      { "#pk": "PK" },
      { ":pk": `${email}-season` },
      null,
      true,
    );
  });
});
