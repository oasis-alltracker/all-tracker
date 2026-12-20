// Readability pass (2026-12-13): keeps text from getting too small, too faint,
// or ignoring the cap on the phone's text-size setting again.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  baseText,
  MIN_TEXT_SIZE,
  SYMBOL_STYLES,
} from "../src/theme/textStyles.js";
import { palettes } from "../src/theme/palettes.js";

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// WCAG 2 contrast ratio between two #rrggbb colours.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("text sizes", () => {
  it(`keeps every text style at ${MIN_TEXT_SIZE}pt or more`, () => {
    for (const [name, style] of Object.entries(baseText)) {
      if (SYMBOL_STYLES.includes(name)) continue;
      assert.ok(
        style.fontSize >= MIN_TEXT_SIZE,
        `${name} is ${style.fontSize}pt; the minimum is ${MIN_TEXT_SIZE}`,
      );
    }
  });

  it("only exempts symbol styles that exist", () => {
    for (const name of SYMBOL_STYLES) assert.ok(baseText[name], name);
  });

  it("never sets a line height shorter than the text", () => {
    for (const [name, style] of Object.entries(baseText)) {
      if (style.lineHeight) assert.ok(style.lineHeight >= style.fontSize, name);
    }
  });
});

describe("text colours", () => {
  const c = palettes.light.colors;
  const g = palettes.light.gradients;
  const o = palettes.light.onboarding;
  // Everything main and secondary text can sit on, including the pink
  // journal box, the card gradients and the Welcome screen's orbs.
  const anySurface = [
    c.background,
    c.surface,
    c.surfaceWarm,
    c.fulfilledBg,
    c.accent,
    o.journalMoment,
    ...o.orbs,
    ...Object.values(g).flat(),
    ...Object.values(palettes.light.practiceGradients).flat(),
  ];
  // Green and terracotta only appear on plain and fulfilled surfaces.
  const plainSurface = [
    c.background,
    c.surface,
    c.surfaceWarm,
    c.fulfilledBg,
    ...g.fulfilled,
  ];

  const cases = [
    ["text", c.text, anySurface, 4.5],
    ["textMuted", c.textMuted, anySurface, 4.5],
    ["fulfilledText", c.fulfilledText, plainSurface, 4.5],
    ["overdue", c.overdue, plainSurface, 4.5],
    // Placeholders may be lighter than real text, but must stay readable.
    ["placeholder", c.placeholder, [c.background, c.surface, c.surfaceWarm], 3],
    ["onPrimary", c.onPrimary, [c.primary], 4.5],
  ];

  for (const [name, colour, surfaces, target] of cases) {
    it(`${name} reaches ${target}:1 on every surface it sits on`, () => {
      for (const surface of surfaces) {
        const ratio = contrast(colour, surface);
        assert.ok(
          ratio >= target,
          `${name} ${colour} on ${surface} is ${ratio.toFixed(2)}:1`,
        );
      }
    });
  }
});

// Relaunch code: everything built on the Oasis theme, plus the relaunch
// folders. Legacy screens (ValueSheet.js) aren't checked.
const RELAUNCH_DIRS = [
  "src/components/ui",
  "src/components/auth",
  "src/screens/Auth",
  "src/screens/Onboarding",
  "src/screens/Home",
];
const USES_THEME = /from ["'](\.\.?\/)+(theme|src\/theme)["']|useOasisTheme/;

function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : jsFiles(p);
    return /\.jsx?$/.test(e.name) ? [p] : [];
  });
}

const relaunchFiles = [...jsFiles(path.join(APP, "src")), path.join(APP, "App.js")]
  .map((p) => [path.relative(APP, p), fs.readFileSync(p, "utf8")])
  .filter(([rel]) => !rel.startsWith("src/theme/"))
  .filter(([rel]) => rel !== "src/components/ui/Text.js")
  .filter(
    ([rel, src]) =>
      RELAUNCH_DIRS.some((d) => rel.startsWith(d + "/")) || USES_THEME.test(src),
  );

describe("the cap on the phone's text-size setting", () => {
  it("finds the relaunch files", () => {
    assert.ok(relaunchFiles.length > 30, `${relaunchFiles.length} files`);
  });

  it("uses the shared Text and TextInput, not React Native's", () => {
    const rnImport = /import\s*\{([^}]*)\}\s*from\s*["']react-native["']/g;
    for (const [rel, src] of relaunchFiles) {
      for (const [, names] of src.matchAll(rnImport)) {
        const bad = names
          .split(",")
          .map((n) => n.trim().split(/\s+as\s+/)[0])
          .filter((n) => n === "Text" || n === "TextInput");
        assert.deepEqual(
          bad,
          [],
          `${rel} imports ${bad.join(", ")} from react-native; use components/ui/Text`,
        );
      }
    }
  });

  it("takes text sizes from the theme, never a number in a screen", () => {
    // A number here would skip the type scale (and this test's minimum).
    for (const [rel, src] of relaunchFiles) {
      assert.doesNotMatch(
        src,
        /\b(fontSize|lineHeight)\s*:\s*\d/,
        `${rel}: add a named style to src/theme/textStyles.js instead`,
      );
    }
  });

  it("wraps the shared Text for animated text, never Animated.Text", () => {
    // Covers React Native's Animated and Reanimated's, which both offer these.
    for (const [rel, src] of relaunchFiles) {
      assert.doesNotMatch(
        src,
        /\bAnimated\.(Text|TextInput)\b/,
        `${rel}: use Animated.createAnimatedComponent(Text) with components/ui/Text`,
      );
    }
  });
});
