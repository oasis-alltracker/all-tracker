import SeasonsAPI from "../api/user/seasonsAPI";
import UserAPI from "../api/user/userAPI";
import JournalEntriesAPI from "../api/journal/journalEntriesAPI";

// DEV ONLY: after onboarding saves, reads the user, season and journal entry
// back from the backend and reports in the Metro terminal:
//   [Onboarding check] ✅ User has the intention
// Read-only, and never prints what the user wrote. Never affects the app.
export default async function checkOnboarding(token, draft, saved) {
  const report = (ok, label) =>
    console.log(`[Onboarding check] ${ok ? "✅" : "❌"} ${label}`);

  // The backend's ordinary reads can be a moment behind its writes.
  await new Promise((resolve) => setTimeout(resolve, 1500));

  try {
    const intention = draft.intention.trim() || undefined;
    const entryID = saved.journal?.ID;
    const seasonID = saved.season.ID;

    const { data: user } = await UserAPI.getUser(token);
    report(user?.seasonID === seasonID, "User is in the season just started");
    report(
      user?.intention === intention,
      intention ? "User has the intention" : "User has no intention (skipped)",
    );

    const seasons = await SeasonsAPI.getSeasons(token);
    const season = seasons?.find((row) => row.SK === seasonID);
    report(
      season && season.intention === intention,
      intention
        ? "Season has the intention"
        : "Season has no intention (skipped)",
    );
    report(
      season && (season.baselineEntryId ?? undefined) === entryID,
      entryID
        ? "Season points to the journal entry"
        : "Season points to no entry (skipped)",
    );

    if (entryID) {
      const entries = await JournalEntriesAPI.getJournalEntriesForToday(
        token,
        entryID.slice(0, 8),
      );
      report(
        entries?.some((entry) => entry.SK === entryID),
        "That journal entry exists",
      );
    }
  } catch (e) {
    report(false, `Couldn't check: ${e.message}`);
  }
}
