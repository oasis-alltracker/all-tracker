// Home screen (Home Screen Spec; dev plan H-01, H-06). Run with `yarn test`.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { greetingFor, greetingLine } from "../src/utils/greeting.js";
import {
  CARD_ROUTES,
  MAIN_ROUTES,
  routeForNotification,
} from "../src/navigators/mainRoutes.js";
import { SEASON_KEYS, seasons } from "../src/theme/seasons.js";

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(APP, rel), "utf8");

describe("the greeting", () => {
  it("shows the intention in place of the season's line", () => {
    assert.equal(
      greetingLine("You're building something real.", "Steadier mornings"),
      "Steadier mornings",
    );
  });

  it("keeps the season's line without an intention", () => {
    for (const intention of [undefined, null, "", "   "]) {
      assert.equal(greetingLine("Let today flow.", intention), "Let today flow.");
    }
  });

  it("shows the intention as written, only trimmed", () => {
    assert.equal(greetingLine("Let today flow.", "  Time outside "), "Time outside");
  });

  it("follows the clock, not the 4 am app day", () => {
    const at = (h) => new Date(2026, 11, 18, h, 30);
    assert.equal(greetingFor("Maya", at(1)), "Good morning, Maya");
    assert.equal(greetingFor("Maya", at(11)), "Good morning, Maya");
    assert.equal(greetingFor("Maya", at(12)), "Good afternoon, Maya");
    assert.equal(greetingFor("Maya", at(17)), "Good evening, Maya");
    assert.equal(greetingFor("", at(9)), "Good morning");
  });
});

describe("home copy", () => {
  it("has every card's line in every season", () => {
    const fields = [
      "emoji",
      "name",
      "greeting",
      "practiceTitle",
      "journalPrompt",
      "nutritionUnfulfilled",
      "fitnessUnfulfilled",
    ];
    for (const key of SEASON_KEYS) {
      for (const field of fields) {
        assert.ok(seasons[key][field]?.trim(), `${key}.${field}`);
      }
    }
  });

  it("calls Understanding's card My Considerations", () => {
    assert.equal(seasons.understanding.practiceTitle, "My Considerations");
  });
});

describe("navigation", () => {
  it("opens every card into a screen of the main stack", () => {
    assert.deepEqual(Object.keys(CARD_ROUTES).sort(), [
      "fitness",
      "journal",
      "nutrition",
      "practice",
    ]);
    for (const route of Object.values(CARD_ROUTES)) {
      assert.ok(MAIN_ROUTES.includes(route), route);
    }
  });

  it("registers every main route, with Home first", () => {
    const main = read("src/screens/Main.js");
    assert.match(main, /initialRouteName="home"/);
    const registered = [...main.matchAll(/<Stack\.Screen name="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(registered, MAIN_ROUTES);
  });

  it("keeps the screens the legacy nutrition flow navigates to by name", () => {
    for (const route of ["mealPage", "searchFood", "barcodeScanner", "setup", "fitness-diet"]) {
      assert.ok(MAIN_ROUTES.includes(route), route);
    }
  });

  it("has no drawer left", () => {
    const files = ["App.js", "src/screens/Main.js", "src/screens/Todos-Habits/index.js", "src/screens/Fitness-Diet/index.js"];
    for (const file of files) {
      assert.doesNotMatch(read(file), /openDrawer|createDrawerNavigator/, file);
    }
    assert.ok(!fs.existsSync(path.join(APP, "src/screens/DrawerScreen.js")));
  });
});

describe("notification taps", () => {
  it("open habits and tasks on top of Home", () => {
    assert.equal(routeForNotification("Habit Journal"), "todos-habits");
    assert.equal(routeForNotification("Task Reminder"), "todos-habits");
  });

  it("send the cut Mood & Sleep reminders to Home", () => {
    for (const title of ["Wellness check-in", "Sleep review", "Bedtime reminder"]) {
      assert.equal(routeForNotification(title), "home");
    }
  });

  it("ignore anything else", () => {
    assert.equal(routeForNotification("Something new"), null);
    assert.equal(routeForNotification(undefined), null);
  });

  it("only ever lead to main routes", () => {
    for (const title of ["Habit Journal", "Task Reminder", "Wellness check-in"]) {
      assert.ok(MAIN_ROUTES.includes(routeForNotification(title)));
    }
  });
});
