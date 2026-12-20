// What the home cards show, worked out from the backend's records. Plain
// functions with no React Native imports, so unit tests can load them.
import { relativeDate, shortDate } from "../../utils/dateLabels.js";
import { addDays, daysBetween, weekdayOf } from "../../utils/dates.js";
import { copy } from "./copy.js";

const MAX_TASKS = 3; // Master Spec §3: at most 3 tasks on the card
// Home looks a week ahead, today included (decided 2026-12-20). Later tasks
// wait on the full screen. It matches the labels: every one is a weekday.
const DAYS_SHOWN = 7;
const isDay = (value) => /^\d{8}$/.test(value ?? "");

// --- Habits -----------------------------------------------------------------

// habitStatusList rows → habit pills. The list also carries today's ticks of
// habits that have since been closed or deleted (PK "…-habitStatus"); those
// aren't part of the practice any more.
//
// Habits from before the relaunch can be limits (isPositive: false), where
// reaching the number means going over. They never show as done.
export function buildHabits(rows) {
  return rows
    .filter((row) => !row.PK?.endsWith("-habitStatus"))
    .map((row) => {
      const target = Number(row.threshold) || 1;
      const count = Number(row.count) || 0;
      return {
        id: row.SK,
        name: row.name,
        count,
        target,
        done: row.isPositive !== false && count >= target,
      };
    });
}

// --- Tasks ------------------------------------------------------------------

// One-off tasks (toDos) due within the week or with no date, and recurring
// ones due by today (tasks), in one list: past due, today, soonest date, then
// no date. On the same day, recurring tasks go first, since they belong to
// that day. `raw` is the backend record.
export function buildTasks(toDos, recurring, today) {
  const lastDay = addDays(today, DAYS_SHOWN - 1);
  const tasks = [
    ...recurring.map((raw) => ({
      key: `task-${raw.SK}`,
      name: raw.name,
      due: isDay(raw.nextDueDate) ? raw.nextDueDate : null,
      recurring: true,
      raw,
    })),
    ...toDos.map((raw) => ({
      key: `toDo-${raw.toDoID}`,
      name: raw.name,
      due: isDay(raw.dateStamp) ? raw.dateStamp : null,
      recurring: false,
      raw,
    })),
  ].filter((task) => !task.due || task.due <= lastDay);
  const rank = (task) => task.due ?? "99999999";
  // Array.sort is stable: tasks due the same day keep the order above.
  return tasks.sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0));
}

export const visibleTasks = (tasks) => tasks.slice(0, MAX_TASKS);

// Task date hierarchy (Master Spec §5). Null without a date.
export function dueLabel(due, today) {
  if (!due) return null;
  const days = daysBetween(today, due);
  if (days < 0) return { text: shortDate(due, today), tone: "pastDue" };
  return { text: relativeDate(due, today), tone: days === 0 ? "today" : "later" };
}

// When a recurring task comes round again once it's ticked: its next scheduled
// weekday after today, or after its due date if that's later. One tick clears
// the days that went by, so it doesn't come straight back.
export function nextDue(schedule, due, today) {
  const from = due > today ? due : today;
  const weekdays = (schedule ?? []).map(Number);
  for (let i = 1; i <= 7; i++) {
    const day = addDays(from, i);
    if (weekdays.includes(weekdayOf(day))) return day;
  }
  return addDays(from, 7);
}

// The request that saves a task as done or not done: { id, body }.
//   saved   what the backend has now. A one-off task's ID contains it.
//   done    what to save. Saving "not done" puts the original record back.
export function taskUpdate(task, { saved, done, today }) {
  const { raw } = task;
  if (!task.recurring) {
    return {
      id: `${saved}-${raw.dateStamp}-${raw.toDoID}`,
      body: {
        name: raw.name,
        description: raw.description ?? "",
        dateStamp: raw.dateStamp,
        toDoID: raw.toDoID,
        isComplete: done,
      },
    };
  }
  const completed = raw.completionList ?? [];
  return {
    id: raw.SK,
    // No dateStamp: the backend would recalculate the due date from it and
    // empty the completion list.
    body: {
      name: raw.name,
      description: raw.description ?? "",
      schedule: raw.schedule,
      completionList: done ? [...completed, raw.nextDueDate] : completed,
      nextDueDate: done
        ? nextDue(raw.schedule, raw.nextDueDate, today)
        : raw.nextDueDate,
    },
  };
}

// "2 of 4 habits · 3 tasks remaining". A part with nothing in it is left out;
// null when both are.
export function progressLabel(habits, tasksLeft) {
  const habitsDone = habits?.length
    ? copy.practice.habitsDone(habits.filter((h) => h.done).length, habits.length)
    : null;
  const tasksRemaining = tasksLeft ? copy.practice.tasksRemaining(tasksLeft) : null;
  if (habitsDone && tasksRemaining) {
    return copy.practice.progress(habitsDone, tasksRemaining);
  }
  return habitsDone ?? tasksRemaining;
}

// --- Nutrition --------------------------------------------------------------

// foodEntries/macros gives one total per meal: { Breakfast: { calorieCount } }
export function totalCalories(macros) {
  return Math.round(
    Object.values(macros ?? {}).reduce(
      (sum, meal) => sum + (Number(meal?.calorieCount) || 0),
      0,
    ),
  );
}

// 1840 → "1,840"
export const withCommas = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
