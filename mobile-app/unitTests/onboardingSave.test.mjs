import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createSaveState,
  runSaves,
} from "../src/screens/Onboarding/saveSteps.js";

const NOW = new Date(2026, 11, 14, 9, 5); // Mon Dec 14, 9:05 am

const DRAFT = {
  name: " Aidan ",
  season: "building",
  steps: ["habits", "tasks", "journal", "intention"],
  journalPrompt: "Who are you building toward?",
  habits: [{ name: "Read", emoji: "📖" }],
  tasks: ["Call the bank"],
  journalText: " Someone steady. ",
  intention: " Steadier mornings ",
};

// Records every call, and hands out IDs: season-1, entry-1, … `failOn` makes
// calls to that function fail, as if the connection dropped.
function fakeApi() {
  const calls = [];
  const counts = {};
  const api = { calls, failOn: null };
  const define = (name, result) => {
    api[name] = async (...args) => {
      if (api.failOn === name) throw new Error(`${name} failed`);
      calls.push([name, ...args]);
      return result?.();
    };
  };
  const nextID = (kind) => () => {
    counts[kind] = (counts[kind] ?? 0) + 1;
    return `${kind}-${counts[kind]}`;
  };
  define("createSeason", nextID("season"));
  define("createJournalEntry", nextID("entry"));
  [
    "updateSeason",
    "updateName",
    "createHabit",
    "createToDo",
    "updateJournalEntry",
    "deleteJournalEntry",
    "completeSetup",
  ].forEach((name) => define(name));
  // The arguments of each call to `name`.
  api.to = (name) => calls.filter(([n]) => n === name).map(([, ...a]) => a);
  return api;
}

let api, saved;
beforeEach(() => {
  api = fakeApi();
  saved = createSaveState();
});

const save = (changes = {}) =>
  runSaves({ ...DRAFT, ...changes }, saved, api, NOW);

async function saveFailingOn(name, changes) {
  api.failOn = name;
  await assert.rejects(save(changes), new RegExp(`${name} failed`));
  api.failOn = null;
}

describe("a first save", () => {
  it("saves everything, finishing setup last", async () => {
    const result = await save();

    assert.deepEqual(api.calls, [
      ["createSeason", "building", "20261214"],
      ["updateName", "Aidan"],
      [
        "createHabit",
        {
          name: "Read",
          emoji: "📖",
          isPositive: true,
          threshold: 1,
          season: "building",
          dateStamp: "20261214",
        },
      ],
      [
        "createToDo",
        { name: "Call the bank", description: "", dateStamp: "20261220" },
      ],
      [
        "createJournalEntry",
        {
          entryType: "guided_prompt",
          season: "building",
          dateStamp: "20261214",
          time: "09:05",
          promptText: "Who are you building toward?",
          bodyText: "Someone steady.",
        },
      ],
      [
        "updateSeason",
        "season-1",
        {
          baselineEntryId: "entry-1",
          intention: "Steadier mornings",
          intentionConfirmedAt: "20261214",
        },
      ],
      ["completeSetup"],
    ]);
    assert.deepEqual(result, { habits: 1, tasks: 1, journal: true });
  });

  it("dates everything by the app day before 4 am", async () => {
    await runSaves(DRAFT, saved, api, new Date(2026, 11, 15, 1, 30));

    assert.deepEqual(api.to("createSeason"), [["building", "20261214"]]);
    assert.equal(api.to("createJournalEntry")[0][0].dateStamp, "20261214");
    assert.equal(api.to("createJournalEntry")[0][0].time, "01:30");
    assert.equal(api.to("updateSeason")[0][1].intentionConfirmedAt, "20261214");
  });

  it("leaves out steps the season doesn't have", async () => {
    const result = await save({ steps: ["journal", "intention"] });

    assert.deepEqual(api.to("createHabit"), []);
    assert.deepEqual(api.to("createToDo"), []);
    assert.deepEqual(result, { habits: 0, tasks: 0, journal: true });
  });

  it("links a habit to its entry type", async () => {
    await save({
      habits: [{ name: "Journal", emoji: "✍️", linkedEntryType: "journal" }],
    });
    assert.equal(api.to("createHabit")[0][0].linkedEntryType, "journal");
  });
});

describe("skipping", () => {
  it("the journal: saves the intention with no starting entry", async () => {
    const result = await save({ journalText: "  " });

    assert.deepEqual(api.to("createJournalEntry"), []);
    assert.deepEqual(api.to("updateSeason"), [
      [
        "season-1",
        {
          intention: "Steadier mornings",
          intentionConfirmedAt: "20261214",
        },
      ],
    ]);
    assert.equal(result.journal, false);
  });

  it("the intention: links only the entry", async () => {
    await save({ intention: " " });
    assert.deepEqual(api.to("updateSeason"), [
      ["season-1", { baselineEntryId: "entry-1" }],
    ]);
  });

  it("both: sends neither", async () => {
    await save({ journalText: "", intention: "" });

    assert.deepEqual(api.to("createJournalEntry"), []);
    assert.deepEqual(api.to("updateSeason"), []);
    assert.equal(api.to("completeSetup").length, 1);
  });

  it("everything: still finishes setup", async () => {
    await save({
      name: "",
      habits: [],
      tasks: [],
      journalText: "",
      intention: "",
    });
    assert.deepEqual(
      api.calls.map(([name]) => name),
      ["createSeason", "completeSetup"],
    );
  });
});

describe("retrying", () => {
  for (const step of [
    "createSeason",
    "updateName",
    "createHabit",
    "createToDo",
    "createJournalEntry",
    "updateSeason",
    "completeSetup",
  ]) {
    it(`after ${step} fails: saves everything exactly once`, async () => {
      await saveFailingOn(step);
      assert.deepEqual(api.to("completeSetup"), []);
      await save();

      const retried = [...api.calls];
      const clean = fakeApi();
      await runSaves(DRAFT, createSaveState(), clean, NOW);
      assert.deepEqual(retried, clean.calls);
    });
  }

  it("links the intention to the season and entry from the first try", async () => {
    await saveFailingOn("updateSeason");
    await save();

    assert.equal(api.to("createSeason").length, 1);
    assert.equal(api.to("createJournalEntry").length, 1);
    const [[seasonID, changes]] = api.to("updateSeason");
    assert.equal(seasonID, "season-1");
    assert.equal(changes.baselineEntryId, "entry-1");
  });
});

describe("changing the journal entry after a failed save", () => {
  it("updates the saved entry rather than creating a second", async () => {
    await saveFailingOn("updateSeason");
    await save({ journalText: "Someone braver." });

    assert.equal(api.to("createJournalEntry").length, 1);
    assert.deepEqual(api.to("updateJournalEntry"), [
      ["entry-1", "Someone braver."],
    ]);
    assert.equal(api.to("updateSeason")[0][1].baselineEntryId, "entry-1");
  });

  it("keeps trying if that update fails", async () => {
    await saveFailingOn("completeSetup");
    await saveFailingOn("updateJournalEntry", { journalText: "Braver." });
    await save({ journalText: "Braver." });

    assert.equal(api.to("createJournalEntry").length, 1);
    assert.deepEqual(api.to("updateJournalEntry"), [["entry-1", "Braver."]]);
  });

  it("doesn't update it for spaces alone", async () => {
    await saveFailingOn("completeSetup");
    await save({ journalText: "Someone steady.  " });
    assert.deepEqual(api.to("updateJournalEntry"), []);
  });

  it("removes it if they clear it", async () => {
    await saveFailingOn("completeSetup");
    const result = await save({ journalText: "" });

    assert.deepEqual(api.to("deleteJournalEntry"), [["entry-1"]]);
    assert.deepEqual(api.to("updateSeason").at(-1), [
      "season-1",
      { baselineEntryId: null },
    ]);
    assert.equal(result.journal, false);
  });
});

describe("changing the intention after a failed save", () => {
  it("sends only the new one", async () => {
    await saveFailingOn("completeSetup");
    await save({ intention: "Rest" });

    assert.deepEqual(api.to("updateSeason").at(-1), [
      "season-1",
      { intention: "Rest", intentionConfirmedAt: "20261214" },
    ]);
  });

  it("clears it if they skip it", async () => {
    await saveFailingOn("completeSetup");
    await save({ intention: "" });

    assert.deepEqual(api.to("updateSeason").at(-1), [
      "season-1",
      { intention: null, intentionConfirmedAt: "20261214" },
    ]);
  });

  it("sends nothing if it hasn't changed", async () => {
    await saveFailingOn("completeSetup");
    await save();
    assert.equal(api.to("updateSeason").length, 1);
  });
});

describe("changing season after a failed save", () => {
  const restoring = {
    season: "restoring",
    steps: ["journal", "intention", "habits"],
    journalPrompt: "What are you letting go of?",
  };

  it("puts the intention on the new season", async () => {
    await saveFailingOn("completeSetup");
    await save(restoring);

    assert.deepEqual(
      api.to("createSeason").map(([key]) => key),
      ["building", "restoring"],
    );
    assert.deepEqual(api.to("updateSeason").at(-1), [
      "season-2",
      {
        baselineEntryId: "entry-2",
        intention: "Steadier mornings",
        intentionConfirmedAt: "20261214",
      },
    ]);
  });

  it("replaces the entry, so it has the new season and prompt", async () => {
    await saveFailingOn("completeSetup");
    await save(restoring);

    assert.deepEqual(api.to("deleteJournalEntry"), [["entry-1"]]);
    const [, [entry]] = api.to("createJournalEntry");
    assert.equal(entry.season, "restoring");
    assert.equal(entry.promptText, "What are you letting go of?");
  });

  it("there and back ends in the first season", async () => {
    await saveFailingOn("completeSetup");
    await saveFailingOn("completeSetup", restoring);
    await save();

    assert.deepEqual(
      api.to("createSeason").map(([key]) => key),
      ["building", "restoring", "building"],
    );
    assert.equal(api.to("updateSeason").at(-1)[0], "season-3");
  });
});
