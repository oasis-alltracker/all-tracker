import { appDay, endOfThisWeek, toTimeString } from "../../utils/dates.js";

// What onboarding saves, and in what order. Kept apart from the real API calls
// (saveOnboarding.js) so it can be tested on its own.
//
// `saved` outlives a failed attempt, so a retry carries on where it stopped:
// nothing that went through is saved twice, and anything the user changed in
// the meantime is brought up to date.
export function createSaveState() {
  return {
    done: new Set(), // names, habits and tasks already saved
    season: null, // { key, ID } of the season the user is now in
    journal: null, // { ID, season, text } of the saved entry
    linked: null, // { seasonID, entryID, intention } as last sent to the season
  };
}

//   draft  { name, season, steps, journalPrompt, habits, tasks, journalText,
//            intention }
//   api    the calls, already signed in (see saveOnboarding.js)
//
// Throws on the first failure. Returns what was saved, for the closing screen.
export async function runSaves(draft, saved, api, now = new Date()) {
  const { season, steps } = draft;
  const day = appDay(now);

  const once = async (key, write) => {
    if (saved.done.has(key)) return;
    await write();
    saved.done.add(key);
  };

  // Compared with the last season saved, not all of them: going to another
  // season and back has to make the first one current again.
  if (saved.season?.key !== season) {
    saved.season = { key: season, ID: await api.createSeason(season, day) };
  }

  const name = draft.name.trim();
  if (name) await once(`name:${name}`, () => api.updateName(name));

  const habits = steps.includes("habits") ? draft.habits : [];
  for (const habit of habits) {
    await once(`habit:${habit.name}`, () =>
      api.createHabit({
        name: habit.name,
        emoji: habit.emoji,
        // Library habits like Journal tick themselves off later (Stream J/F/N).
        ...(habit.linkedEntryType && {
          linkedEntryType: habit.linkedEntryType,
        }),
        isPositive: true,
        threshold: 1,
        season,
        dateStamp: day,
      }),
    );
  }

  const tasks = steps.includes("tasks") ? draft.tasks : [];
  for (const task of tasks) {
    await once(`task:${task}`, () =>
      api.createToDo({
        name: task,
        description: "",
        dateStamp: endOfThisWeek(day),
      }),
    );
  }

  await saveJournalEntry(draft, saved, api, now);
  await linkSeason(draft, saved, api, day);

  // Last, so a half-finished save never lets the user skip onboarding.
  await once("setupComplete", () => api.completeSetup());

  return {
    habits: habits.length,
    tasks: tasks.length,
    journal: saved.journal !== null,
  };
}

async function saveJournalEntry(draft, saved, api, now) {
  const text = draft.journalText.trim();

  // Cleared since it was saved, or written for a season they've since left
  // (whose prompt it would still carry).
  if (saved.journal && (!text || saved.journal.season !== draft.season)) {
    await api.deleteJournalEntry(saved.journal.ID);
    saved.journal = null;
  }
  if (!text || saved.journal?.text === text) return;

  if (saved.journal) {
    await api.updateJournalEntry(saved.journal.ID, text);
    saved.journal.text = text;
    return;
  }

  const ID = await api.createJournalEntry({
    entryType: "guided_prompt",
    season: draft.season,
    dateStamp: appDay(now),
    time: toTimeString(now),
    promptText: draft.journalPrompt,
    bodyText: text,
  });
  saved.journal = { ID, season: draft.season, text };
}

// Puts the intention on the season, and links the journal entry as the
// season's starting point. Either can be missing; with neither, sends nothing.
async function linkSeason(draft, saved, api, day) {
  const seasonID = saved.season.ID;
  const entryID = saved.journal?.ID ?? null;
  const intention = draft.intention.trim() || null;

  // What this season already has. A different season starts from nothing.
  const before =
    saved.linked?.seasonID === seasonID
      ? saved.linked
      : { entryID: null, intention: null };

  const changes = {};
  if (entryID !== before.entryID) changes.baselineEntryId = entryID;
  if (intention !== before.intention) {
    changes.intention = intention;
    changes.intentionConfirmedAt = day;
  }
  if (Object.keys(changes).length === 0) return;

  await api.updateSeason(seasonID, changes);
  saved.linked = { seasonID, entryID, intention };
}
