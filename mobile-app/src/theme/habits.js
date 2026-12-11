// Habit library (Habits Onboarding Spec, 2026-11-18). Every preset a season
// shows in onboarding, plus 22 habits that are useful but belong to no one
// season. Names are plain on purpose ("Read", not "Read 10 pages"): amounts,
// times and reminders are set later from the habit's Edit modal.
//
//   id               stable key (season presets refer to these)
//   name, emoji      what's saved on the habit
//   group            where it sits in the "See all habits" library
//   linkedEntryType  optional: the habit ticks itself off when a matching
//                    entry is saved (backend utils/habitLinks.js). Tapping
//                    the habit still counts too.
//   variantOf        a season's softer name for a library habit (e.g. Restoring's
//                    "Gentle stretch"). Shown in that season's presets only; the
//                    library lists the plainer habit once.

export const HABIT_GROUPS = [
  { key: "body", label: "Body" },
  { key: "mind", label: "Mind & creativity" },
  { key: "rest", label: "Rest" },
  { key: "connection", label: "Connection" },
  { key: "home", label: "Home & life" },
  { key: "lettingGo", label: "Letting go" },
];

const HABITS = [
  // Body
  { id: "drink_water", name: "Drink water", emoji: "💧", group: "body" },
  {
    id: "move_your_body",
    name: "Move your body",
    emoji: "🏃",
    group: "body",
    linkedEntryType: "fitness",
  },
  {
    id: "train",
    name: "Train",
    emoji: "🏋️",
    group: "body",
    linkedEntryType: "workout",
  },
  { id: "stretch", name: "Stretch", emoji: "🤸", group: "body" },
  { id: "go_for_a_walk", name: "Go for a walk", emoji: "🚶", group: "body" },
  {
    id: "eat_a_nourishing_meal",
    name: "Eat a nourishing meal",
    emoji: "🥗",
    group: "body",
    linkedEntryType: "meal",
  },
  { id: "cook_a_meal", name: "Cook a meal", emoji: "🍲", group: "body" },
  { id: "run", name: "Run", emoji: "🏃", group: "body" },
  { id: "swim", name: "Swim", emoji: "🏊", group: "body" },
  { id: "bike_ride", name: "Bike ride", emoji: "🚲", group: "body" },
  { id: "yoga", name: "Yoga", emoji: "🧘‍♀️", group: "body" },
  { id: "walk_the_dog", name: "Walk the dog", emoji: "🐕", group: "body" },
  {
    id: "take_your_medication",
    name: "Take your medication",
    emoji: "💊",
    group: "body",
  },
  { id: "cold_shower", name: "Cold shower", emoji: "🚿", group: "body" },

  // Mind & creativity
  { id: "meditate", name: "Meditate", emoji: "🧘", group: "mind" },
  { id: "read", name: "Read", emoji: "📖", group: "mind" },
  {
    id: "journal",
    name: "Journal",
    emoji: "✍️",
    group: "mind",
    linkedEntryType: "journal",
  },
  {
    id: "record_your_dreams",
    name: "Record your dreams",
    emoji: "🌙",
    group: "mind",
    linkedEntryType: "dream",
  },
  { id: "breathe", name: "Breathe", emoji: "🌬️", group: "mind" },
  { id: "sit_in_quiet", name: "Sit in quiet", emoji: "🤫", group: "mind" },
  { id: "focused_work", name: "Focused work", emoji: "🎯", group: "mind" },
  {
    id: "practice_a_skill",
    name: "Practice a skill",
    emoji: "🎸",
    group: "mind",
  },
  { id: "plan_your_day", name: "Plan your day", emoji: "🗓️", group: "mind" },
  // TODO(copy): open question in the spec — keep, or "Step outside your comfort zone"?
  {
    id: "do_one_hard_thing",
    name: "Do one hard thing",
    emoji: "⛰️",
    group: "mind",
  },
  { id: "play_music", name: "Play music", emoji: "🎵", group: "mind" },
  { id: "make_something", name: "Make something", emoji: "🎨", group: "mind" },
  {
    id: "learn_something",
    name: "Learn something",
    emoji: "🌱",
    group: "mind",
  },
  {
    id: "gratitude",
    name: "Notice what you're grateful for",
    emoji: "🙏",
    group: "mind",
  },
  {
    id: "prayer",
    name: "Prayer or spiritual practice",
    emoji: "🕯️",
    group: "mind",
  },

  // Rest
  {
    id: "wind_down_for_bed",
    name: "Wind down for bed",
    emoji: "🛏️",
    group: "rest",
  },
  {
    id: "go_to_bed_early",
    name: "Go to bed early",
    emoji: "🛏️",
    group: "rest",
  },
  { id: "rest", name: "Rest", emoji: "😴", group: "rest" },
  { id: "drink_tea", name: "Drink tea", emoji: "🍵", group: "rest" },
  {
    id: "do_one_kind_thing",
    name: "Do one kind thing for yourself",
    emoji: "💛",
    group: "rest",
  },
  { id: "warm_bath", name: "Warm bath", emoji: "🛁", group: "rest" },
  {
    id: "take_a_real_break",
    name: "Take a real break",
    emoji: "☕",
    group: "rest",
  },

  // Connection
  {
    id: "connect_with_someone",
    name: "Connect with someone",
    emoji: "💬",
    group: "connection",
  },
  {
    id: "talk_it_through",
    name: "Talk it through",
    emoji: "💬",
    group: "connection",
  },
  {
    id: "reach_out_to_someone",
    name: "Reach out to someone",
    emoji: "💬",
    group: "connection",
  },
  {
    id: "time_with_loved_ones",
    name: "Time with loved ones",
    emoji: "👨‍👩‍👧",
    group: "connection",
  },
  {
    id: "help_someone",
    name: "Help someone",
    emoji: "🤝",
    group: "connection",
  },
  {
    id: "play_with_kids_or_pets",
    name: "Play with your kids or pets",
    emoji: "🧸",
    group: "connection",
  },

  // Home & life
  {
    id: "tidy_your_space",
    name: "Tidy your space",
    emoji: "🧹",
    group: "home",
  },
  {
    id: "spend_time_outside",
    name: "Spend time outside",
    emoji: "🌳",
    group: "home",
  },
  {
    id: "tend_to_your_plants",
    name: "Tend to your plants",
    emoji: "🪴",
    group: "home",
  },
  { id: "make_your_bed", name: "Make your bed", emoji: "🧺", group: "home" },
  {
    id: "check_in_on_finances",
    name: "Check in on your finances",
    emoji: "💰",
    group: "home",
  },

  // Letting go: library only, so the app never presumes someone has a
  // problem. "Less ___" lets the user define their own goal.
  { id: "unplug", name: "Unplug", emoji: "📵", group: "lettingGo" },
  {
    id: "less_social_media",
    name: "Less social media",
    emoji: "📱",
    group: "lettingGo",
  },
  { id: "less_alcohol", name: "Less alcohol", emoji: "🍷", group: "lettingGo" },
  {
    id: "less_caffeine",
    name: "Less caffeine",
    emoji: "☕",
    group: "lettingGo",
  },
  {
    id: "smoke_free_day",
    name: "Smoke-free day",
    emoji: "🚭",
    group: "lettingGo",
  },

  // Softer seasonal variants (presets only).
  {
    id: "gentle_stretch",
    name: "Gentle stretch",
    emoji: "🤸",
    group: "body",
    variantOf: "stretch",
  },
  {
    id: "take_a_quiet_walk",
    name: "Take a quiet walk",
    emoji: "🚶",
    group: "body",
    variantOf: "go_for_a_walk",
  },
  {
    id: "get_some_fresh_air",
    name: "Get some fresh air",
    emoji: "🌤️",
    group: "home",
    variantOf: "spend_time_outside",
  },
];

const BY_ID = Object.fromEntries(HABITS.map((h) => [h.id, h]));

export function getHabit(id) {
  const habit = BY_ID[id];
  if (!habit) throw new Error(`Unknown habit id: ${id}`);
  return habit;
}

export const getHabits = (ids) => ids.map(getHabit);

// The "See all habits" sheet: every habit except the seasonal variants,
// grouped by what it tends to (not by season).
export const HABIT_LIBRARY = HABIT_GROUPS.map((group) => ({
  ...group,
  habits: HABITS.filter((h) => h.group === group.key && !h.variantOf),
}));

// Icons offered when a user names their own habit (decided 2026-11-18):
// a calm, curated set, plus a tile for any emoji from the phone's keyboard.
export const CUSTOM_HABIT_EMOJI = [
  "🌱",
  "🌿",
  "🌸",
  "🌻",
  "🌙",
  "☀️",
  "⭐",
  "🔥",
  "💧",
  "🌊",
  "⛰️",
  "🌳",
  "🍃",
  "🪴",
  "🐕",
  "🐈",
  "🧘",
  "🏃",
  "🚶",
  "🤸",
  "🏋️",
  "🚲",
  "🏊",
  "🧗",
  "📖",
  "✍️",
  "🎨",
  "🎵",
  "🎸",
  "🧠",
  "💡",
  "🎯",
  "🍵",
  "🥗",
  "🍎",
  "🛏️",
  "💬",
  "💛",
  "🙏",
];
