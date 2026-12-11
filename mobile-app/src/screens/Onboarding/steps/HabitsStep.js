import React, { useEffect, useState } from "react";
import { Text } from "react-native";
import { makeStyles } from "../../../theme";
import {
  PressableScale,
  PrimaryButton,
  SecondaryTextButton,
} from "../../../components/ui";
import StepLayout, { StepHeader } from "../components/StepLayout";
import HabitGrid from "../components/HabitGrid";
import HabitLibrarySheet from "../components/HabitLibrarySheet";
import AddHabitSheet from "../components/AddHabitSheet";
import { HABIT_LIBRARY } from "../../../theme/habits";
import { copy } from "../copy";

// Habits setup (O-03–O-07; mock #screen-habits; Habits Onboarding Spec).
// Lightweight on purpose: a habit is a name + emoji, done once a day.
// Amounts, times and reminders are set later from the habit's Edit modal.
//
// Each season shows its own eight presets (theme/seasons.js). "+ Add your
// own" names a habit with an icon; "See all habits" opens the full library.
// Habits picked from either that aren't presets join the grid as extra chips.
//
// Cap: the guidance says 2–3, so 3 (kept 2026-11-18 over the spec's "nothing
// enforced"). A season can set its own `max` (Restoring: 1, "one small
// thing"), where picking another habit swaps it in instead.
export const MAX_HABITS = 3;

export default function HabitsStep({
  config, // season.onboarding.habits
  habits,
  setHabits,
  progress,
  onBack,
  onNext,
  onSkip, // only when config.skippable
  saving,
}) {
  const styles = useStyles();
  const [sheet, setSheet] = useState(null); // "add" | "library" | null

  const max = config.max ?? MAX_HABITS;
  const single = max === 1;
  const isSelected = (habit) => habits.some((h) => same(h.name, habit.name));
  // With a cap of 1 nothing ever dims: picking another habit swaps it in.
  const full = !single && habits.length >= max;

  // Picks can carry over from another season (back to Season, choose again).
  useEffect(() => {
    if (habits.length > max) setHabits(habits.slice(0, max));
  }, [habits, max, setHabits]);

  const select = (habit) => setHabits(single ? [habit] : [...habits, habit]);

  const toggle = (habit) => {
    if (isSelected(habit)) {
      setHabits(habits.filter((h) => !same(h.name, habit.name)));
    } else if (!full) {
      select(habit);
    }
  };

  // In the library, a single-pick season closes the sheet on its one choice.
  const toggleFromLibrary = (habit) => {
    toggle(habit);
    if (single && !isSelected(habit)) setSheet(null);
  };

  // Typing the name of a habit we already offer picks that one, so it keeps
  // its linked entry type. A preset also keeps the icon its chip shows.
  const addOwn = (habit) => {
    const preset = config.suggestions.find((h) => same(h.name, habit.name));
    const known = HABIT_LIBRARY.flatMap((g) => g.habits).find((h) =>
      same(h.name, habit.name),
    );
    const noIcon = habit.emoji === copy.habits.customEmoji;
    const match =
      preset ??
      (known && { ...known, emoji: noIcon ? known.emoji : habit.emoji });
    if (!isSelected(habit) && !full) select(match ?? habit);
    setSheet(null);
  };

  // Presets first, then anything picked from the library or named by the user.
  const extras = habits.filter(
    (h) => !config.suggestions.some((s) => same(s.name, h.name)),
  );
  const chips = [...config.suggestions, ...extras];

  return (
    <StepLayout
      progress={progress}
      onBack={onBack}
      ignoreKeyboard
      footer={
        <>
          <PrimaryButton
            title={copy.continue}
            onPress={onNext}
            loading={saving}
          />
          {config.skippable ? (
            <SecondaryTextButton
              title={copy.skip}
              onPress={onSkip}
              disabled={saving}
              style={styles.skip}
            />
          ) : null}
        </>
      }
    >
      {({ compact }) => (
        <>
          <StepHeader
            label={copy.habits.label}
            question={config.question}
            guidance={config.guidance}
          />

          <HabitGrid
            habits={chips}
            isSelected={isSelected}
            onToggle={toggle}
            full={full}
            compact={compact}
          />

          <PressableScale
            onPress={full ? undefined : () => setSheet("add")}
            disabled={full}
            accessibilityLabel={copy.habits.addOwn}
            style={[
              styles.addOwn,
              compact && styles.addOwnCompact,
              full && styles.dimmed,
            ]}
          >
            <Text style={styles.addOwnText}>{copy.habits.addOwn}</Text>
          </PressableScale>

          <SecondaryTextButton
            title={copy.habits.seeAll}
            onPress={() => setSheet("library")}
            style={styles.seeAll}
          />

          {/* Sheets, so the keyboard never pushes the habit grid around. */}
          <AddHabitSheet
            visible={sheet === "add"}
            onClose={() => setSheet(null)}
            onAdd={addOwn}
          />
          <HabitLibrarySheet
            visible={sheet === "library"}
            onClose={() => setSheet(null)}
            isSelected={isSelected}
            onToggle={toggleFromLibrary}
            full={full}
          />
        </>
      )}
    </StepLayout>
  );
}

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

const useStyles = makeStyles((t) => ({
  addOwn: {
    marginTop: 10,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: t.colors.border,
    borderRadius: t.radius.item,
    padding: 14,
    alignItems: "center",
  },
  addOwnCompact: { marginTop: t.sp.sm, paddingVertical: 10 },
  addOwnText: { ...t.text.chipLabel, color: t.colors.textMuted },
  dimmed: { opacity: 0.4 },
  seeAll: { alignSelf: "center", marginTop: t.sp.xs },
  skip: { marginTop: t.sp.sm },
}));
