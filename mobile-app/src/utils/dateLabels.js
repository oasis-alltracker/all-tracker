// The dates people see. Every relaunch screen gets them from here; stored
// dates stay "YYYYMMDD" (utils/dates.js). The words are in copy.js.
import { copy } from "./copy.js"; // extensions so unit tests can load it
import { daysBetween, weekdayOf } from "./dates.js";

// "20261225" → "Dec 25", or "Dec 25, 2028" outside today's year
export function shortDate(dateStamp, today) {
  const month = copy.dates.months[Number(dateStamp.slice(4, 6)) - 1];
  const day = Number(dateStamp.slice(6, 8));
  const year = dateStamp.slice(0, 4);
  return year === today.slice(0, 4)
    ? copy.dates.monthDay(month, day)
    : copy.dates.monthDayYear(month, day, year);
}

// "Today", "Tomorrow", the weekday for the rest of the next week, or the date.
// A week from today shows its date, since its weekday would read as today's.
export function relativeDate(dateStamp, today) {
  const days = daysBetween(today, dateStamp);
  if (days === 0) return copy.dates.today;
  if (days === 1) return copy.dates.tomorrow;
  if (days > 1 && days < 7) return copy.dates.weekdays[weekdayOf(dateStamp)];
  return shortDate(dateStamp, today);
}
