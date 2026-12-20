// Drives the Oasis web build with Playwright and saves phone-sized screenshots.
//
//   node capture.mjs <web build folder> <output folder>
//
// It serves the build itself on 127.0.0.1 and blocks every request that isn't
// to that local server, so nothing can reach the live backend (or anywhere
// else). The clock, time zone, locale and Math.random are fixed so that the
// same code gives the same pixels on every run.
import { chromium } from "playwright";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const WEB = path.resolve(process.argv[2] || "");
const OUT = path.resolve(process.argv[3] || "./output/current");
if (!process.argv[2] || !fs.existsSync(path.join(WEB, "index.html"))) {
  console.error("Usage: node capture.mjs <web build folder> <output folder>");
  process.exit(2);
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// A small static server for the web build, on a free local port.
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".json": "application/json",
  ".css": "text/css", ".ttf": "font/ttf", ".otf": "font/otf", ".png": "image/png",
  ".jpg": "image/jpeg", ".ico": "image/x-icon", ".svg": "image/svg+xml",
};
const server = http.createServer((req, res) => {
  let p = path.join(WEB, decodeURIComponent(req.url.split("?")[0]));
  if (!p.startsWith(WEB)) {
    res.writeHead(403);
    return res.end();
  }
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(WEB, "index.html");
  res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const BASE = `http://127.0.0.1:${server.address().port}`;
// Every screenshot shows this moment, in this time zone.
const FIXED_TIME = new Date("2026-06-15T09:30:00-06:00");

// Sample answers typed into the flow. Shown in the screenshots.
const SAMPLE = {
  name: "Maya",
  tasks: ["Book the dentist", "Plan Sunday's long run"],
  journal: {
    building: "Someone who shows up for themselves, even on the slow days.",
    leveling_up: "Training with intent and finishing the projects I start.",
    flowing: "Mornings outside, a clear head, and no rush.",
    understanding: "I keep saying yes when I mean maybe. I want to notice why.",
    restoring: "The need to have everything figured out right now.",
  },
  intention: {
    building: "Steadier mornings",
    leveling_up: "Finishing what I start",
    flowing: "Time outside",
    understanding: "Being honest with myself",
    restoring: "Rest without guilt",
  },
};
const SEASONS = {
  building: { name: "Building", steps: ["habits", "tasks", "journal", "intention"], max: 3 },
  leveling_up: { name: "Leveling Up", steps: ["habits", "tasks", "journal", "intention"], max: 3 },
  flowing: { name: "Flowing", steps: ["habits", "journal", "intention"], max: 3 },
  understanding: { name: "Understanding", steps: ["journal", "intention", "habits"], max: 3 },
  restoring: { name: "Restoring", steps: ["journal", "intention", "habits"], max: 1 },
};
const only = process.env.SEASONS ? process.env.SEASONS.split(",") : Object.keys(SEASONS);

const blocked = [];
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  colorScheme: "light",
  reducedMotion: "reduce",
  timezoneId: "America/Denver",
  locale: "en-US",
});
// Some screens pick a random example (the intention step's placeholder, for
// one). Seed Math.random so every run picks the same ones.
await context.addInitScript(() => {
  let seed = 20261213;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
});
await context.route("**/*", (route) => {
  const url = route.request().url();
  if (url.startsWith(BASE) || url.startsWith("data:") || url.startsWith("blob:")) {
    return route.continue();
  }
  blocked.push(`${route.request().method()} ${url.split("?")[0]}`);
  return route.abort();
});

const pageErrors = [];
const settle = (page, ms = 900) => page.waitForTimeout(ms);
const shot = async (page, name, opts = {}) => {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, animations: "disabled", caret: "hide", ...opts });
  console.log("saved", file);
};
const open = async (query) => {
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_TIME);
  page.on("pageerror", (e) => {
    pageErrors.push(`${query}: ${e.message}`);
    console.log("[page error]", e.message);
  });
  await page.goto(`${BASE}/?${query}`, { waitUntil: "networkidle" });
  await page.waitForSelector("#harness-ready", { timeout: 30000 });
  await settle(page, 1500);
  return page;
};
const click = (page, text) => page.getByText(text, { exact: true }).last().click();

// 1. Design gallery: one tall image plus phone-height slices.
{
  const page = await open("view=gallery");
  await shot(page, "gallery-00-full", { fullPage: true });
  await page.close();
}

// 2. Onboarding, once per season.
let common = false;
for (const key of only) {
  const s = SEASONS[key];
  const page = await open("view=onboarding");
  const pre = (n, step) => (common ? null : `onboarding-common-${n}-${step}`);

  if (pre(1, "welcome")) await shot(page, pre(1, "welcome"));
  await click(page, "Begin");
  await settle(page);

  if (pre(2, "name")) await shot(page, `${pre(2, "name")}-empty`);
  await page.getByPlaceholder("Your first name").fill(SAMPLE.name);
  if (pre(2, "name")) await shot(page, pre(2, "name"));
  await click(page, "Continue");
  await settle(page);

  if (pre(3, "season")) await shot(page, `${pre(3, "season")}-empty`);
  await page.locator(`[aria-label^="${s.name}. "]`).first().click();
  await settle(page, 500);
  await shot(page, `onboarding-${key}-03-season-picked`);
  await click(page, "Continue");
  await settle(page);

  const counts = { habits: 0, tasks: 0, journal: 0 };
  for (let i = 0; i < s.steps.length; i++) {
    const step = s.steps[i];
    const n = String(i + 4).padStart(2, "0");
    const last = i === s.steps.length - 1;
    await shot(page, `onboarding-${key}-${n}-${step}`);

    if (step === "habits") {
      // HabitGrid gives each chip accessibilityRole="checkbox", which
      // react-native-web renders as role="checkbox". (Its accessibilityState
      // isn't mapped on web, so there is no aria-checked to go by.)
      const chips = page.getByRole("checkbox");
      const total = await chips.count();
      if (!total) throw new Error(`No habit chips found on the ${s.name} habits step`);
      const pick = Math.min(s.max === 1 ? 1 : 2, total);
      for (let c = 0; c < pick; c++) {
        await chips.nth(c).click();
        await settle(page, 300);
      }
      counts.habits = pick;
      await shot(page, `onboarding-${key}-${n}-${step}-picked`);
    } else if (step === "tasks") {
      const input = page.getByPlaceholder("Add a task...");
      for (const t of SAMPLE.tasks) {
        await input.fill(t);
        await input.press("Enter");
        await settle(page, 300);
      }
      counts.tasks = SAMPLE.tasks.length;
      await page.locator("body").click({ position: { x: 5, y: 120 } });
      await settle(page, 500);
      await shot(page, `onboarding-${key}-${n}-${step}-added`);
    } else if (step === "journal") {
      await page.getByPlaceholder(/Write freely/).fill(SAMPLE.journal[key]);
      counts.journal = 1;
      await settle(page, 300);
      await shot(page, `onboarding-${key}-${n}-${step}-written`);
    } else if (step === "intention") {
      await page.getByLabel("Your intention").fill(SAMPLE.intention[key]);
      await settle(page, 300);
      await shot(page, `onboarding-${key}-${n}-${step}-written`);
    }

    // The last setup step saves to the backend, so stop before it.
    if (last) break;
    await click(page, step === "intention" ? "Set my intention" : "Continue");
    await settle(page);
  }
  await page.close();

  // Closing screen, with what this run added.
  const q = new URLSearchParams({
    view: "closing",
    season: key,
    habits: String(counts.habits),
    tasks: String(counts.tasks),
    journal: String(counts.journal),
    intention: SAMPLE.intention[key],
  });
  const closing = await open(q.toString());
  await shot(closing, `onboarding-${key}-${String(s.steps.length + 4).padStart(2, "0")}-closing`);
  await closing.close();
  common = true;
}

// 3. Home: each season with sample habits and tasks, then with none. Building
// also with an intention, a ticked task, everything done, and the menu open.
for (const key of only) {
  const page = await open(`view=home&season=${key}&name=${SAMPLE.name}`);
  await shot(page, `home-${key}`);
  await page.close();
  const empty = await open(`view=home&season=${key}&name=${SAMPLE.name}&state=empty`);
  await shot(empty, `home-${key}-empty`);
  await empty.close();
}
if (only.includes("building")) {
  const q = (extra) => `view=home&season=building&name=${SAMPLE.name}&${extra}`;
  const withIntention = await open(q(`intention=${encodeURIComponent(SAMPLE.intention.building)}`));
  await shot(withIntention, "home-building-intention");
  await withIntention.close();
  for (const state of ["ticked", "done"]) {
    const page = await open(q(`state=${state}`));
    await shot(page, `home-building-${state}`);
    await page.close();
  }
  const menu = await open(q("menu=1"));
  await shot(menu, "home-building-menu");
  await menu.close();
}

await browser.close();
server.close();
console.log(blocked.length ? `Blocked ${blocked.length} outside requests:\n${blocked.join("\n")}` : "No outside requests were attempted.");
if (pageErrors.length) console.log(`${pageErrors.length} page errors (see above).`);
// A log next to the images, for anyone reading the run later.
fs.writeFileSync(
  path.join(OUT, "capture-log.json"),
  JSON.stringify({ blocked: [...new Set(blocked)], pageErrors }, null, 2),
);
