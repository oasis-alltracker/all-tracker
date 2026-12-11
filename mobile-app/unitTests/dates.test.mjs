// Run with `yarn test` (Node's built-in test runner, nothing to install).
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  appDay,
  daysBetween,
  endOfThisWeek,
  toTimeString,
} from "../src/utils/dates.js";

const originalTZ = process.env.TZ;
afterEach(() => {
  if (originalTZ === undefined) delete process.env.TZ;
  else process.env.TZ = originalTZ;
});

// Each case: [moment, expected local clock, expected app day]. Checking the
// clock too proves the moment is the one the case says it is.
function check(zone, cases) {
  process.env.TZ = zone;
  for (const [moment, clock, day] of cases) {
    const now = new Date(moment);
    assert.equal(toTimeString(now), clock, `${zone} ${moment} clock`);
    assert.equal(appDay(now), day, `${zone} ${moment} app day`);
  }
}

describe("appDay", () => {
  it("rolls over at 4 am, not midnight", () => {
    check("America/Denver", [
      ["2026-12-15T10:59:59.999Z", "03:59", "20261214"],
      ["2026-12-15T11:00:00.000Z", "04:00", "20261215"],
      ["2026-12-15T19:00:00Z", "12:00", "20261215"],
      ["2026-12-16T06:59:59Z", "23:59", "20261215"],
      ["2026-12-16T07:00:00Z", "00:00", "20261215"],
      ["2026-12-16T10:59:59Z", "03:59", "20261215"],
      ["2026-12-16T11:00:00Z", "04:00", "20261216"],
    ]);
  });

  it("crosses months, years and leap days", () => {
    check("America/Denver", [
      ["2027-01-01T08:00:00Z", "01:00", "20261231"],
      ["2027-03-01T08:00:00Z", "01:00", "20270228"],
      ["2028-03-01T08:00:00Z", "01:00", "20280229"],
    ]);
  });

  it("handles clocks going forward (2 am becomes 3 am)", () => {
    check("America/Denver", [
      ["2027-03-14T08:59:00Z", "01:59", "20270313"],
      ["2027-03-14T09:00:00Z", "03:00", "20270313"],
      ["2027-03-14T09:59:59Z", "03:59", "20270313"],
      ["2027-03-14T10:00:00Z", "04:00", "20270314"],
    ]);
  });

  it("handles clocks going back (1 am happens twice)", () => {
    check("America/Denver", [
      ["2027-11-07T07:30:00Z", "01:30", "20271106"],
      ["2027-11-07T08:30:00Z", "01:30", "20271106"],
      ["2027-11-07T10:59:59Z", "03:59", "20271106"],
      ["2027-11-07T11:00:00Z", "04:00", "20271107"],
    ]);
  });

  it("handles clocks changing at midnight", () => {
    // Beirut skips midnight: Mar 27 23:59 is followed by Mar 28 01:00.
    check("Asia/Beirut", [
      ["2027-03-27T21:59:00Z", "23:59", "20270327"],
      ["2027-03-27T22:00:00Z", "01:00", "20270327"],
      ["2027-03-28T00:59:59Z", "03:59", "20270327"],
      ["2027-03-28T01:00:00Z", "04:00", "20270328"],
    ]);
  });

  it("handles a 30-minute clock change and half-hour zones", () => {
    // Lord Howe: 2:00 am goes back to 1:30 am on Apr 4, 2027.
    check("Australia/Lord_Howe", [
      ["2027-04-03T14:45:00Z", "01:45", "20270403"],
      ["2027-04-03T15:15:00Z", "01:45", "20270403"],
      ["2027-04-03T17:29:59Z", "03:59", "20270403"],
      ["2027-04-03T17:30:00Z", "04:00", "20270404"],
    ]);
    check("Asia/Kolkata", [
      ["2026-12-14T22:29:59Z", "03:59", "20261214"],
      ["2026-12-14T22:30:00Z", "04:00", "20261215"],
    ]);
  });

  it("gives every day exactly one rollover, all year", () => {
    for (const zone of [
      "America/Denver",
      "Asia/Beirut",
      "Australia/Lord_Howe",
      "America/Santiago",
      "Pacific/Auckland",
    ]) {
      process.env.TZ = zone;
      let previous = null;
      // Every 15 minutes through 2027.
      const end = Date.UTC(2028, 0, 1);
      for (let ms = Date.UTC(2027, 0, 1); ms < end; ms += 15 * 60 * 1000) {
        const now = new Date(ms);
        const day = appDay(now);
        if (previous !== null && day !== previous) {
          assert.equal(daysBetween(previous, day), 1, `${zone} ${now}`);
          assert.equal(toTimeString(now), "04:00", `${zone} ${now}`);
        }
        previous = day;
      }
    }
  });
});

describe("addDays and daysBetween", () => {
  it("counts calendar days", () => {
    assert.equal(addDays("20261231", 1), "20270101");
    assert.equal(addDays("20270301", -1), "20270228");
    assert.equal(addDays("20261215", 0), "20261215");
    assert.equal(daysBetween("20261215", "20261215"), 0);
    assert.equal(daysBetween("20261215", "20261222"), 7);
    assert.equal(daysBetween("20261222", "20261215"), -7);
    assert.equal(daysBetween("20270101", "20280101"), 365);
  });

  it("counts a 23- or 25-hour day as one", () => {
    process.env.TZ = "America/Denver";
    assert.equal(daysBetween("20270313", "20270314"), 1);
    assert.equal(daysBetween("20270314", "20270315"), 1);
    assert.equal(daysBetween("20271106", "20271107"), 1);
    assert.equal(daysBetween("20271107", "20271108"), 1);
    assert.equal(addDays("20270313", 1), "20270314");
    assert.equal(addDays("20271107", 1), "20271108");
  });
});

describe("endOfThisWeek", () => {
  it("is the coming Sunday, or the day itself on Sunday", () => {
    assert.equal(endOfThisWeek("20261214"), "20261220"); // Monday
    assert.equal(endOfThisWeek("20261219"), "20261220"); // Saturday
    assert.equal(endOfThisWeek("20261220"), "20261220"); // Sunday
  });

  it("starts the new week at 4 am on Monday", () => {
    process.env.TZ = "America/Denver";
    const before = new Date("2026-12-14T10:59:59Z"); // Monday 03:59
    const after = new Date("2026-12-14T11:00:00Z"); // Monday 04:00
    assert.equal(endOfThisWeek(appDay(before)), "20261213");
    assert.equal(endOfThisWeek(appDay(after)), "20261220");
  });
});
