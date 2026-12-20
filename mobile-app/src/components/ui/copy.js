// Copy built into the shared components. Nearly all of it is only read aloud
// by VoiceOver and TalkBack.
export const copy = {
  add: "Add",
  back: "Back",
  closeSheet: "Swipe down to close",
  page: (page, count) => `Page ${page} of ${count}`,
  fulfilledCard: (title, fulfilledText) => `${title}. ${fulfilledText}`,
  season: (name) => `${name} season`,
  changeSeason: (name) => `${name} season. Change season`,
  habit: {
    done: (name) => `${name}, done`,
    count: (name, count, target) => `${name}, ${count} of ${target}`,
    countDone: (name, count, target) => `${name}, ${count} of ${target}, done`,
  },
  moreHabits: (count) => (count === 1 ? "1 more habit" : `${count} more habits`),
};
