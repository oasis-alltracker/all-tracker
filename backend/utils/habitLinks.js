// What a habit can be linked to (relaunch). A linked habit is ticked off
// automatically when the user saves a matching entry elsewhere in the app;
// tapping the habit still counts too. The auto-tick itself is built with
// the journal, fitness and nutrition screens.
//
//   journal  any journal entry
//   dream    a dream journal entry
//   fitness  any fitness entry (movement or workout)
//   workout  a workout entry
//   meal     any meal entry (tracked or reflective)
const LINKED_ENTRY_TYPES = ["journal", "dream", "fitness", "workout", "meal"];

function isValidLinkedEntryType(value) {
  return LINKED_ENTRY_TYPES.includes(value);
}

module.exports = { LINKED_ENTRY_TYPES, isValidLinkedEntryType };
