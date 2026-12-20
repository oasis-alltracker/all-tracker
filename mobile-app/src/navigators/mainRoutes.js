// Routes of the signed-in app (screens/Main.js). Plain data, no React Native
// imports, so unit tests can load it.

// Every screen in the main stack. Home is first and always at the bottom, so
// back from any section leads home.
export const MAIN_ROUTES = [
  "home",
  "todos-habits",
  "fitness-diet",
  "journal",
  "mealPage",
  "searchFood",
  "barcodeScanner",
  "setup",
];

// Where each home card leads until its section is rebuilt (decided
// 2026-12-18): Daily Practice and Nutrition/Fitness open the legacy screens,
// Journal a holding screen.
export const CARD_ROUTES = {
  practice: "todos-habits",
  nutrition: "fitness-diet",
  fitness: "fitness-diet",
  journal: "journal",
};

// The screen a notification tap opens, by the notification's title. Habit and
// task reminders open their section on top of Home; reminders from the cut
// Mood & Sleep section open Home. Anything else changes nothing (null).
const NOTIFICATION_ROUTES = {
  "Habit Journal": "todos-habits",
  "Task Reminder": "todos-habits",
  "Wellness check-in": "home",
  "Sleep review": "home",
  "Bedtime reminder": "home",
};

export function routeForNotification(title) {
  return NOTIFICATION_ROUTES[title] ?? null;
}
