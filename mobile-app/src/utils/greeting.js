import { copy } from "./copy.js"; // extension so unit tests can load it

// "Good morning, Aidan", or just "Good morning" without a name. Follows the
// clock, not the app day: at 1 am it's morning (thesis_alignment.md, "App day").
export function greetingFor(name, now = new Date()) {
  const hour = now.getHours();
  const part = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const trimmed = name?.trim();
  return trimmed ? copy.greeting[`${part}Named`](trimmed) : copy.greeting[part];
}

// The greeting's second line: the user's intention, shown on its own, or the
// season's line when there isn't one (thesis_alignment.md, "On the home
// screen"). Onboarding's preview shows the same rule as they type.
export function greetingLine(seasonGreeting, intention) {
  return intention?.trim() || seasonGreeting;
}
