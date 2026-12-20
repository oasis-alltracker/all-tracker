// Date helpers for the relaunch screens. The backend keys days by a
// "YYYYMMDD" dateStamp and stores times as "HH:MM".
//
// The app's day runs from 4 am to 4 am on the device's clock
// (docs/thesis_alignment.md, "App day"), so a tick at 1 am counts for the day
// the user is still living. Get every "today" from appDay() and work with
// dateStamps from there. Never compare raw dates anywhere else.
//
// The legacy screens don't use this file; their day still starts at midnight.

const DAY_STARTS_AT = 4; // 4 am
// Day arithmetic happens in UTC, where every day is exactly 24 hours.
const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (n) => String(n).padStart(2, "0");

// The app day a moment falls in: Tue 2026-12-15 01:00 → "20261214".
//
// Reads the clock rather than subtracting four hours: on the nights the
// clocks change, 4 am is three or five hours after midnight.
export function appDay(now = new Date()) {
  const daysBack = now.getHours() < DAY_STARTS_AT ? 1 : 0;
  return addDays(
    `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`,
    -daysBack,
  );
}

// ("20261231", 1) → "20270101"
export function addDays(dateStamp, days) {
  const date = new Date(toUTC(dateStamp) + days * DAY_MS);
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
}

// Whole days from one dateStamp to another: ("20261214", "20261215") → 1.
// Negative when `to` is earlier.
export function daysBetween(from, to) {
  return (toUTC(to) - toUTC(from)) / DAY_MS;
}

// The "This week" due date (Master Spec §5 add-task sheet; also used for
// tasks added in onboarding): the coming Sunday, or the day itself on Sunday.
// Sunday ends the week to match the backend's getDay() numbering (0 = Sunday).
export function endOfThisWeek(dateStamp = appDay()) {
  const weekday = new Date(toUTC(dateStamp)).getUTCDay();
  return addDays(dateStamp, (7 - weekday) % 7);
}

// The clock time, not shifted by the app day: 09:05 → "09:05"
export function toTimeString(date = new Date()) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toUTC(dateStamp) {
  return Date.UTC(
    Number(dateStamp.slice(0, 4)),
    Number(dateStamp.slice(4, 6)) - 1,
    Number(dateStamp.slice(6, 8)),
  );
}

// The day of the week, 0 = Sunday, as the backend numbers them.
export function weekdayOf(dateStamp) {
  return new Date(toUTC(dateStamp)).getUTCDay();
}

// How long until the app's day rolls over at the next 4 am.
export function msUntilNextAppDay(now = new Date()) {
  const daysAhead = now.getHours() < DAY_STARTS_AT ? 0 : 1;
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysAhead,
    DAY_STARTS_AT,
  );
  return next - now;
}
