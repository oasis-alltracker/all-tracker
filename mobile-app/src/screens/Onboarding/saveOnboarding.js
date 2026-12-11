import { getAccessToken } from "../../user/keychain";
import SeasonsAPI from "../../api/user/seasonsAPI";
import UserAPI from "../../api/user/userAPI";
import HabitsAPI from "../../api/habits/habitsAPI";
import ToDosAPI from "../../api/toDos/toDosAPI";
import JournalEntriesAPI from "../../api/journal/journalEntriesAPI";
import { getSeason } from "../../theme";
import { runSaves } from "./saveSteps";

// The legacy dashboard (screens/Main.js, DrawerScreen.js) reads
// user.trackingPreferences without a null check and decides which sections
// to show from it. Until the new home screen (Stream H) replaces it, new
// users still need this, with the sections the relaunch keeps switched on.
// TODO(H): remove once Main.js is gone.
const LEGACY_TRACKING_PREFERENCES = {
  habitsSelected: true,
  toDosSelected: true,
  dietSelected: true,
  fitnessSelected: true,
  moodSelected: false,
  sleepSelected: false,
};

// Saves everything the user entered (see saveSteps.js for what and how).
//
//   draft  { name, season, habits: [{ name, emoji, linkedEntryType? }],
//            tasks: [string], journalText, intention }
//   saved  from createSaveState(); pass the same one again to retry
//
// Throws on the first failure; the caller shows an error and lets the user retry.
export async function saveOnboarding(draft, saved) {
  const token = await getAccessToken();
  const season = getSeason(draft.season);

  const result = await runSaves(
    {
      ...draft,
      steps: season.onboarding.steps,
      journalPrompt: season.journalPrompt,
    },
    saved,
    apiFor(token),
  );

  // DEV ONLY: reads it all back and reports in the Metro terminal.
  if (__DEV__) require("../../dev/checkOnboarding").default(token, draft, saved);

  return result;
}

const expectOk = ({ status }) => {
  if (status !== 200) throw new Error(`User update failed (${status})`);
};

function apiFor(token) {
  return {
    createSeason: async (season, day) =>
      (await SeasonsAPI.createSeason(token, season, day)).ID,
    updateSeason: (ID, changes) => SeasonsAPI.updateSeason(token, ID, changes),
    updateName: async (name) => expectOk(await UserAPI.updateName(name, token)),
    createHabit: (habit) => HabitsAPI.createHabit(token, habit),
    createToDo: (toDo) => ToDosAPI.createToDo(token, toDo),
    createJournalEntry: async (entry) =>
      (await JournalEntriesAPI.createJournalEntry(token, entry)).ID,
    updateJournalEntry: (ID, bodyText) =>
      JournalEntriesAPI.updateJournalEntry(token, ID, { bodyText }),
    deleteJournalEntry: (ID) => JournalEntriesAPI.deleteJournalEntry(token, ID),
    completeSetup: async () =>
      expectOk(
        await UserAPI.updateUser(true, LEGACY_TRACKING_PREFERENCES, token),
      ),
  };
}
