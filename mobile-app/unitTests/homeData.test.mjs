// What the home cards show, and ticking tasks from them. Run with `yarn test`.
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import {
  buildHabits,
  buildTasks,
  dueLabel,
  nextDue,
  progressLabel,
  taskUpdate,
  totalCalories,
  visibleTasks,
  withCommas,
} from "../src/screens/Home/homeData.js";
import { createTaskTicks } from "../src/screens/Home/taskTicks.js";
import { SEASON_KEYS, seasons } from "../src/theme/seasons.js";
import { msUntilNextAppDay } from "../src/utils/dates.js";

const TODAY = "20261220"; // a Sunday

describe("habits on the card", () => {
  const habit = (extra) => ({ PK: "a-habit", SK: "1", name: "Read", isPositive: true, threshold: 1, ...extra });

  it("are done once they reach their target", () => {
    const done = (extra) => buildHabits([habit(extra)])[0].done;
    assert.equal(done({}), false);
    assert.equal(done({ count: 1 }), true);
    assert.equal(done({ count: 3, threshold: 8 }), false);
    assert.equal(done({ count: 8, threshold: "8" }), true); // legacy modals save text
  });

  it("never show an old limit habit as done", () => {
    assert.equal(buildHabits([habit({ isPositive: false, count: 2, threshold: 2 })])[0].done, false);
  });

  it("leave out today's ticks of closed and deleted habits", () => {
    const rows = [habit(), habit({ PK: "a-habitStatus", SK: "20261220-9", name: "Gone", count: 1 })];
    assert.deepEqual(buildHabits(rows).map((h) => h.name), ["Read"]);
  });
});

describe("tasks on the card", () => {
  const toDo = (name, dateStamp) => ({ toDoID: name, name, dateStamp });
  const tasks = buildTasks(
    [
      toDo("someday", "noDueDate"),
      toDo("friday", "20261225"),
      toDo("late", "20261218"),
      toDo("tomorrow", "20261221"),
      toDo("today", TODAY),
    ],
    [
      { SK: "r", name: "repeats", nextDueDate: "20261219", schedule: [6] },
      { SK: "s", name: "repeats today", nextDueDate: TODAY, schedule: [0] },
    ],
    TODAY,
  );

  it("go past due, today, soonest, then no date", () => {
    assert.deepEqual(
      tasks.map((t) => t.name),
      ["late", "repeats", "repeats today", "today", "tomorrow", "friday", "someday"],
    );
  });

  it("show three", () => {
    assert.deepEqual(visibleTasks(tasks).map((t) => t.name), ["late", "repeats", "repeats today"]);
  });

  it("stop a week ahead, today included", () => {
    const names = buildTasks(
      [toDo("in 6 days", "20261226"), toDo("in 7 days", "20261227"), toDo("in 2 years", "20281220")],
      [],
      TODAY,
    ).map((t) => t.name);
    assert.deepEqual(names, ["in 6 days"]);
  });

  it("label their dates", () => {
    const label = (due) => dueLabel(due, TODAY);
    assert.equal(label(null), null);
    assert.deepEqual(label("20261218"), { text: "Dec 18", tone: "pastDue" });
    assert.deepEqual(label(TODAY), { text: "Today", tone: "today" });
    assert.deepEqual(label("20261221"), { text: "Tomorrow", tone: "later" });
    assert.deepEqual(label("20261226"), { text: "Saturday", tone: "later" });
    assert.deepEqual(label("20261227"), { text: "Dec 27", tone: "later" });
    assert.deepEqual(label("20270101"), { text: "Jan 1, 2027", tone: "later" });
    assert.deepEqual(label("20251231"), { text: "Dec 31, 2025", tone: "pastDue" });
  });
});

describe("the progress line", () => {
  const habits = [{ done: true }, { done: false }];
  it("counts habits and tasks", () => {
    assert.equal(progressLabel(habits, 3), "2 of 4 habits · 3 tasks remaining".replace("2 of 4", "1 of 2"));
    assert.equal(progressLabel([{ done: false }], 1), "0 of 1 habit · 1 task remaining");
  });
  it("leaves out an empty half, and hides when both are", () => {
    assert.equal(progressLabel(habits, 0), "1 of 2 habits");
    assert.equal(progressLabel([], 2), "2 tasks remaining");
    assert.equal(progressLabel([], 0), null);
    assert.equal(progressLabel(null, undefined), null);
  });
});

describe("empty tasks", () => {
  it("has a line in every season", () => {
    for (const key of SEASON_KEYS) assert.ok(seasons[key].emptyTasks, key);
  });
});

describe("saving a task", () => {
  it("moves a one-off task between its done and not-done IDs", () => {
    const [task] = buildTasks([{ toDoID: "x", name: "Call", dateStamp: "noDueDate", SK: "false-noDueDate-x" }], [], TODAY);
    const tick = taskUpdate(task, { saved: false, done: true, today: TODAY });
    assert.equal(tick.id, task.raw.SK);
    assert.equal(tick.body.isComplete, true);
    assert.equal(tick.body.description, ""); // the database rejects undefined
    const undo = taskUpdate(task, { saved: true, done: false, today: TODAY });
    assert.equal(undo.id, "true-noDueDate-x");
    assert.equal(undo.body.isComplete, false);
  });

  it("moves a recurring task on, and puts it back on undo", () => {
    const raw = { SK: "r", name: "Plants", description: "", schedule: [1, 4], completionList: ["20261210"], nextDueDate: "20261214" };
    const [task] = buildTasks([], [raw], TODAY);
    const { id, body } = taskUpdate(task, { saved: false, done: true, today: TODAY });
    assert.equal(id, "r");
    assert.deepEqual(body.completionList, ["20261210", "20261214"]);
    assert.equal(body.nextDueDate, "20261221");
    assert.ok(!("dateStamp" in body));
    const undo = taskUpdate(task, { saved: true, done: false, today: TODAY }).body;
    assert.deepEqual(undo.completionList, ["20261210"]);
    assert.equal(undo.nextDueDate, "20261214");
  });

  it("finds the next scheduled day after today", () => {
    assert.equal(nextDue([0], TODAY, TODAY), "20261227"); // weekly, Sundays
    assert.equal(nextDue([0, 1, 2, 3, 4, 5, 6], "20261201", TODAY), "20261221");
    assert.equal(nextDue([3, 5], TODAY, TODAY), "20261223");
    assert.equal(nextDue([], TODAY, TODAY), "20261227");
  });
});

describe("nutrition", () => {
  it("adds up the day's meals", () => {
    assert.equal(totalCalories({ Breakfast: { calorieCount: 420.4 }, Dinner: { calorieCount: 1419.5 } }), 1840);
    assert.equal(totalCalories({}), 0);
    assert.equal(withCommas(1840), "1,840");
    assert.equal(withCommas(420), "420");
  });
});

describe("the 4 am refresh", () => {
  it("waits for the next 4 am", () => {
    const hours = (h) => msUntilNextAppDay(new Date(2026, 11, 20, h)) / 3600000;
    assert.equal(hours(3), 1);
    assert.equal(hours(4), 24);
    assert.equal(hours(22), 6);
  });
});

describe("ticking a task", () => {
  const task = { key: "a" };
  let log, saves, ticks;

  // Saves wait until the test lets them through.
  const finish = async (ok = true) => {
    const { resolve, reject } = saves.shift();
    ok ? resolve() : reject(new Error("offline"));
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };

  beforeEach(() => {
    mock.timers.enable({ apis: ["setTimeout"] });
    log = [];
    saves = [];
    ticks = createTaskTicks({
      save: (_, { saved, done }) => {
        log.push(`save ${saved}→${done}`);
        return new Promise((resolve, reject) => saves.push({ resolve, reject }));
      },
      onChange: (keys) => log.push(`ticked [${keys}]`),
      onLeave: (key) => log.push(`leave ${key}`),
      onSettled: () => log.push("settled"),
      onError: () => log.push("error"),
    });
  });
  afterEach(() => mock.timers.reset());

  it("saves straight away and leaves after two seconds", async () => {
    ticks.toggle(task);
    assert.deepEqual(log, ["ticked [a]", "save false→true"]);
    await finish();
    mock.timers.tick(1999);
    assert.ok(!log.includes("leave a"));
    mock.timers.tick(1);
    assert.deepEqual(log.slice(2), ["leave a", "ticked []", "settled"]);
    assert.ok(ticks.isIdle());
  });

  it("is undone by a second tap", async () => {
    ticks.toggle(task);
    await finish();
    ticks.toggle(task);
    await finish();
    mock.timers.tick(5000);
    assert.ok(log.includes("save true→false"));
    assert.ok(!log.includes("leave a"));
    assert.equal(log.at(-1), "settled");
  });

  it("saves the undo only after the tick it undoes", async () => {
    ticks.toggle(task);
    ticks.toggle(task);
    assert.equal(saves.length, 1);
    await finish();
    assert.equal(log.filter((l) => l.startsWith("save")).at(-1), "save true→false");
    assert.ok(!ticks.isIdle());
    await finish();
    assert.ok(ticks.isIdle());
  });

  it("waits for a slow save before the task leaves", async () => {
    ticks.toggle(task);
    mock.timers.tick(5000);
    assert.ok(!log.includes("leave a"));
    await finish();
    assert.ok(log.includes("leave a"));
  });

  it("puts the task back when the save fails", async () => {
    ticks.toggle(task);
    await finish(false);
    mock.timers.tick(5000);
    assert.ok(log.includes("error"));
    assert.ok(!log.includes("leave a"));
    assert.equal(log.at(-1), "settled");
  });

  it("does nothing more once home is gone", async () => {
    ticks.toggle(task);
    ticks.stop();
    const before = log.length;
    await finish();
    mock.timers.tick(5000);
    assert.equal(log.length, before);
  });
});
