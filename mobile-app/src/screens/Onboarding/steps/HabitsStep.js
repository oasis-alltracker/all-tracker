import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { makeStyles } from "../../../theme";
import {
  PressableScale,
  PrimaryButton,
  SecondaryTextButton,
} from "../../../components/ui";
import StepLayout, {
  StepHeader,
  useStepLayout,
} from "../components/StepLayout";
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
  const [sheet, setSheet] = useState(null); // "add" | "library" | "letGo" | null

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
      snugBottom
      footer={
        <>
          <PrimaryButton
            title={copy.continue}
            onPress={onNext}
            loading={saving}
          />
          {config.skippable ? (
            <SkipButton onPress={onSkip} disabled={saving} />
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

          <LinksRow>
            <SecondaryTextButton
              title={copy.habits.seeAll}
              onPress={() => setSheet("library")}
            />
            <SecondaryTextButton
              title={copy.habits.letGo}
              onPress={() => setSheet("letGo")}
            />
          </LinksRow>

          {/* Sheets, so the keyboard never pushes the habit grid around. */}
          <AddHabitSheet
            visible={sheet === "add"}
            onClose={() => setSheet(null)}
            onAdd={addOwn}
          />
          <HabitLibrarySheet
            visible={sheet === "library" || sheet === "letGo"}
            startAt={sheet === "letGo" ? "lettingGo" : undefined}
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

// "Skip": when the step is short of room it sits closer under Continue, its
// touch area kept at 44pt by hitSlop.
function SkipButton({ onPress, disabled }) {
  const styles = useStyles();
  const { compact } = useStepLayout();
  return (
    <SecondaryTextButton
      title={copy.skip}
      onPress={onPress}
      disabled={disabled}
      style={compact ? styles.skipShort : styles.skip}
      hitSlop={compact ? SKIP_SLOP : undefined}
    />
  );
}

// Two quiet links on one centred row, "A · B". If they don't fit (large text)
// they stack instead, without the dot.
function LinksRow({ children }) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const [widths, setWidths] = useState({});
  const [first, second] = React.Children.toArray(children);

  const measure = (key) => (e) => {
    const w = e.nativeEvent.layout.width;
    setWidths((all) => (all[key] === w ? all : { ...all, [key]: w }));
  };
  const needed = (widths.first ?? 0) + (widths.dot ?? 0) + (widths.second ?? 0);
  const stacked = width > 0 && needed > width;

  return (
    <View
      style={[styles.links, stacked && styles.linksStacked]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View style={styles.link} onLayout={measure("first")}>
        {first}
      </View>
      {!stacked ? (
        <Text
          style={styles.dot}
          onLayout={measure("dot")}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          ·
        </Text>
      ) : null}
      <View style={styles.link} onLayout={measure("second")}>
        {second}
      </View>
    </View>
  );
}

const SKIP_SLOP = { top: 4, bottom: 10, left: 10, right: 10 };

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
  addOwnCompact: { marginTop: 6, paddingVertical: t.sp.sm },
  addOwnText: { ...t.text.chipLabel, color: t.colors.textMuted },
  dimmed: { opacity: 0.4 },
  links: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: t.sp.xs,
  },
  linksStacked: { flexDirection: "column" },
  link: { flexShrink: 0 },
  dot: { ...t.text.buttonSecondary, color: t.colors.textMuted },
  skip: { marginTop: t.sp.sm },
  skipShort: { marginTop: t.sp.xs, minHeight: 0, paddingVertical: 6 },
}));
