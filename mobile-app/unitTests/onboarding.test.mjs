import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SEASON_KEYS, seasons } from "../src/theme/seasons.js";
import { intentionQuestion } from "../src/screens/Onboarding/copy.js";
import { greetingFor } from "../src/utils/greeting.js";

describe("season config", () => {
  it("sets up each season in its own order", () => {
    const order = Object.fromEntries(
      SEASON_KEYS.map((key) => [key, seasons[key].onboarding.steps]),
    );
    assert.deepEqual(order, {
      building: ["habits", "tasks", "journal", "intention"],
      leveling_up: ["habits", "tasks", "journal", "intention"],
      flowing: ["habits", "journal", "intention"],
      understanding: ["journal", "intention", "habits"],
      restoring: ["journal", "intention", "habits"],
    });
  });

  it("has intention examples that would fit the field", () => {
    for (const key of SEASON_KEYS) {
      const examples = seasons[key].onboarding.intentionExamples;
      assert.ok(examples.length >= 2, key);
      examples.forEach((line) => assert.ok(line.length <= 40, line));
    }
  });

  it("calls Understanding's Daily Practice My Considerations", () => {
    assert.equal(seasons.understanding.practiceTitle, "My Considerations");
  });
});

describe("intentionQuestion", () => {
  it('says "Now, " only after a journal entry', () => {
    assert.equal(
      intentionQuestion(true),
      "Now, in a few words, what matters most to you this season?",
    );
    assert.equal(
      intentionQuestion(false),
      "In a few words, what matters most to you this season?",
    );
  });
});

describe("greetingFor", () => {
  const at = (hour, minute = 0) => new Date(2026, 11, 14, hour, minute);

  it("follows the clock", () => {
    assert.equal(greetingFor("Aidan", at(1)), "Good morning, Aidan");
    assert.equal(greetingFor("Aidan", at(11, 59)), "Good morning, Aidan");
    assert.equal(greetingFor("Aidan", at(12)), "Good afternoon, Aidan");
    assert.equal(greetingFor("Aidan", at(16, 59)), "Good afternoon, Aidan");
    assert.equal(greetingFor("Aidan", at(17)), "Good evening, Aidan");
  });

  it("leaves out a missing name", () => {
    assert.equal(greetingFor("  ", at(9)), "Good morning");
    assert.equal(greetingFor(undefined, at(9)), "Good morning");
  });
});
