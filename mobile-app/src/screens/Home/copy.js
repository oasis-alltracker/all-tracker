// Home copy that is the same in every season. The seasons' own lines are in
// theme/seasons.js, and the cards' fulfilled lines in its universalCopy.
export const copy = {
  menu: {
    open: "Menu", // read aloud; the button is three lines
    settings: "Settings",
  },
  nutrition: { title: "Nutrition" },
  fitness: { title: "Fitness" },
  journal: {
    title: "Journal",
    holding: "Journal is being rebuilt.", // temporary: goes with JournalHolding.js
    prompt: (prompt) => `“${prompt}”`,
  },
  practice: {
    habitsLabel: "Habits",
    tasksLabel: "Tasks",
    repeats: "Repeats", // read aloud for the ↻ icon
    habitsDone: (done, total) =>
      total === 1 ? `${done} of 1 habit` : `${done} of ${total} habits`,
    tasksRemaining: (count) =>
      count === 1 ? "1 task remaining" : `${count} tasks remaining`,
    // The two lines above, side by side
    progress: (habits, tasks) => `${habits} · ${tasks}`,
  },
  taskSaveFailed: {
    title: "Something went wrong",
    body: "Please try again.",
  },
};
