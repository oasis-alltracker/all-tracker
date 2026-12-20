// Typography (DS-01). Source: docs/oasis_design_system.html "Typography".
//
// React Native selects custom fonts by FAMILY NAME. Android ignores
// fontWeight/fontStyle for custom fonts, and iOS may fake bold/italic, so
// every weight/style here is its own registered family and the text styles
// below never set fontWeight or fontStyle. (The HTML's RN snippet uses one
// family + fontWeight; that doesn't work reliably on device.)
//
// Text styles carry no colour. Components add colour from useOasisTheme().
//
// Plain data with no React Native imports, so unit tests can load it
// (unitTests/readability.test.mjs). typography.js re-exports all of it.

// Family names registered with expo-font (see fontAssets, loaded in App.js).
export const fonts = {
  serifLight: "CormorantGaramond-Light", // 300
  serif: "CormorantGaramond-Regular", // 400
  serifLightItalic: "CormorantGaramond-LightItalic", // 300 italic: seasonal copy
  serifItalic: "CormorantGaramond-Italic", // 400 italic: journal prompt
  sansLight: "DMSans-Light", // 300
  sans: "DMSans-Regular", // 400
  sansMedium: "DMSans-Medium", // 500
};

// Sizes for a 375pt-wide phone. Readability pass (2026-12-13, PREVIEW, not yet
// decided): text is about 2pt larger than the mocks, nothing under 11pt.
// Symbols drawn inside fixed-size shapes (checks, card icon, emoji, the back
// arrow) keep their mock sizes.
export const baseText = {
  // Cormorant Garamond: display, headings, ALL seasonal copy (italic)
  greetingName: { fontFamily: fonts.serif, fontSize: 24 },
  seasonalCopy: { fontFamily: fonts.serifLightItalic, fontSize: 16 },
  journalPrompt: { fontFamily: fonts.serifItalic, fontSize: 22, lineHeight: 28.5 },
  navTitle: { fontFamily: fonts.serif, fontSize: 22, letterSpacing: 1 },
  navBack: { fontFamily: fonts.sans, fontSize: 22 }, // "←" in the screen header
  sheetTitle: { fontFamily: fonts.serifLight, fontSize: 22 },
  completionTitle: { fontFamily: fonts.serifLight, fontSize: 32 },
  cardPrompt: { fontFamily: fonts.serifItalic, fontSize: 15, lineHeight: 22.5 }, // journal prompt on the home card
  fulfilledText: { fontFamily: fonts.serifItalic, fontSize: 14 }, // "Reflected today." on a home card
  completionAffirmation: { fontFamily: fonts.serifLightItalic, fontSize: 17, lineHeight: 27 },

  // DM Sans: UI, body, labels
  cardIcon: { fontFamily: fonts.sans, fontSize: 16 }, // ✦ 🌿 ◈ ◎ above card titles
  cardTitle: { fontFamily: fonts.sansMedium, fontSize: 15 },
  cardSub: { fontFamily: fonts.sansLight, fontSize: 13, lineHeight: 17.5 },
  sectionLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  body: { fontFamily: fonts.sans, fontSize: 16 },
  bodyLight: { fontFamily: fonts.sansLight, fontSize: 15 },
  small: { fontFamily: fonts.sansLight, fontSize: 13 },
  tiny: { fontFamily: fonts.sansLight, fontSize: 12 },
  // HTML's text table says 400, but every badge in the CSS and the mocks is 300.
  badge: { fontFamily: fonts.sansLight, fontSize: 12 },
  button: { fontFamily: fonts.sansMedium, fontSize: 16 },
  buttonSecondary: { fontFamily: fonts.sansLight, fontSize: 13 }, // fitness mock
  pill: { fontFamily: fonts.sansLight, fontSize: 13 },
  pillSelected: { fontFamily: fonts.sans, fontSize: 13 },
  // Habit pills on the home card (home mock: 10px 300; "+N" pill 400)
  input: { fontFamily: fonts.sansLight, fontSize: 16 }, // sheet inputs (foundations/nutrition mocks)
  habitPill: { fontFamily: fonts.sansLight, fontSize: 12 },
  habitPillMore: { fontFamily: fonts.sans, fontSize: 12 },
  habitPillBadge: { fontFamily: fonts.sansMedium, fontSize: 11 }, // counted "3/8"
  taskDate: { fontFamily: fonts.sansLight, fontSize: 12 }, // due date on a task row
  taskDateStrong: { fontFamily: fonts.sans, fontSize: 12 }, // today, past due
  fulfilledCheck: { fontFamily: fonts.sansMedium, fontSize: 10 }, // ✓ in the 18px card check
  completionCheck: { fontFamily: fonts.sans, fontSize: 28 }, // ✓ in the 72px completion check
  habitToggleCheck: { fontFamily: fonts.sansMedium, fontSize: 12 },

  // Onboarding (oasis_onboarding_flow.html)
  welcomeWordmark: { fontFamily: fonts.serifLight, fontSize: 44, letterSpacing: 6 },
  welcomeLine1: { fontFamily: fonts.serif, fontSize: 22 },
  welcomeLine2: { fontFamily: fonts.serifLightItalic, fontSize: 18, lineHeight: 27 },
  welcomeLine3: { fontFamily: fonts.sansLight, fontSize: 14, letterSpacing: 0.5 },
  onboardingQuestion: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 36.5 },
  onboardingLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  onboardingGuidance: { fontFamily: fonts.sansLight, fontSize: 15, lineHeight: 24 },
  onboardingHelper: { fontFamily: fonts.serifLightItalic, fontSize: 18, lineHeight: 26 },
  seasonEmoji: { fontFamily: fonts.sans, fontSize: 28 },
  seasonName: { fontFamily: fonts.sansMedium, fontSize: 17 },
  seasonDesc: { fontFamily: fonts.sansLight, fontSize: 14, lineHeight: 20 },
  chipEmoji: { fontFamily: fonts.sans, fontSize: 20 },
  chipLabel: { fontFamily: fonts.sans, fontSize: 15 },
  onboardingTask: { fontFamily: fonts.sansLight, fontSize: 16 },
  firstEntryPrompt: { fontFamily: fonts.serifItalic, fontSize: 24, lineHeight: 34 },
  closingBody: { fontFamily: fonts.sansLight, fontSize: 16, lineHeight: 27.5 },
  closingAlso: { fontFamily: fonts.sansLight, fontSize: 15, lineHeight: 24 },
  closingAlsoLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },

  // Once set directly in screens; moved here in the readability pass.
  codeInput: { fontFamily: fonts.sans, fontSize: 28, letterSpacing: 10 }, // 6-digit sign-in code
  closingEmoji: { fontFamily: fonts.sans, fontSize: 32 }, // season emoji on Closing
  avatarEmoji: { fontFamily: fonts.sans, fontSize: 19 }, // 🌿 in the 42pt greeting avatar
  tileEmoji: { fontFamily: fonts.sans, fontSize: 20 }, // 36pt icon tiles, Add habit sheet
  toastBody: { fontFamily: fonts.sansLight, fontSize: 15, lineHeight: 22 },
  journalInput: { fontFamily: fonts.sansLight, fontSize: 16, lineHeight: 25 }, // onboarding journal box
};

// Multiplies every fontSize/lineHeight by `factor` (letter spacing unchanged).
export function scaleText(styles, factor) {
  const round = (n) => Math.round(n * factor * 2) / 2; // nearest 0.5pt
  return Object.fromEntries(
    Object.entries(styles).map(([name, s]) => [
      name,
      {
        ...s,
        fontSize: round(s.fontSize),
        ...(s.lineHeight ? { lineHeight: round(s.lineHeight) } : null),
      },
    ]),
  );
}

// App-wide text size: "auto" (decided 2026-11-14, may be revisited).
// Text grows with screen width relative to the mocks' 375pt phone, clamped so
// small phones never go below the mock sizes and iPads don't balloon.
// Measured once at startup; fine because the app is portrait-only.
// To switch to a fixed size later, replace TYPE_SCALE with a number (1 = mocks).
export const TYPE_SCALE_MIN = 1;
export const TYPE_SCALE_MAX = 1.15;

export function autoTypeScale(screenWidth) {
  const raw = screenWidth / 375;
  const clamped = Math.min(TYPE_SCALE_MAX, Math.max(TYPE_SCALE_MIN, raw));
  return Math.round(clamped * 100) / 100;
}

// The phone's own text-size setting (decided 2026-12-13): followed, up to
// 1.3× the sizes above. Applied by the shared Text and TextInput in
// components/ui/Text.js, so relaunch screens must import those, not React
// Native's (unitTests/readability.test.mjs checks). Screens must fit without
// scrolling at the default text size; at larger settings scrolling is fine.
export const MAX_FONT_SCALE = 1.3;

// Symbols drawn inside fixed-size shapes. They keep their mock sizes and
// are exempt from the minimum text size.
export const SYMBOL_STYLES = [
  "cardIcon",
  "navBack",
  "fulfilledCheck",
  "completionCheck",
  "habitToggleCheck",
  "seasonEmoji",
  "chipEmoji",
  "closingEmoji",
  "avatarEmoji",
  "tileEmoji",
];

// No text style may be smaller than this (readability pass, 2026-12-13).
export const MIN_TEXT_SIZE = 11;
