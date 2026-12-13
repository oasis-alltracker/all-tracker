import React, { useRef } from "react";
import { View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { makeStyles } from "../../../theme";
import { HABIT_LIBRARY } from "../../../theme/habits";
import { BottomSheet, PrimaryButton } from "../../../components/ui";
import HabitGrid from "./HabitGrid";
import { copy } from "../copy";

// "See all habits" (Habits Onboarding Spec): the full library, grouped by
// what each habit tends to rather than by season, so nobody is locked out of
// a habit their season didn't suggest. Picks toggle the same selection as
// the presets on the step.
export default function HabitLibrarySheet({
  visible,
  startAt, // optional group key to open at, e.g. "lettingGo"
  onClose,
  isSelected,
  onToggle,
  full,
}) {
  const styles = useStyles();
  const scroll = useRef(null);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={copy.habits.libraryTitle}
      scrollable
      scrollRef={scroll}
    >
      {HABIT_LIBRARY.map((group) => (
        <View
          key={group.key}
          style={styles.group}
          onLayout={
            // Runs as the sheet opens, while it's still off screen.
            group.key === startAt
              ? (e) =>
                  scroll.current?.scrollTo({
                    y: e.nativeEvent.layout.y,
                    animated: false,
                  })
              : undefined
          }
        >
          <Text style={styles.label}>{group.label}</Text>
          <HabitGrid
            habits={group.habits}
            isSelected={isSelected}
            onToggle={onToggle}
            full={full}
            compact
          />
        </View>
      ))}
      <PrimaryButton title={copy.done} onPress={onClose} style={styles.done} />
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  group: { marginBottom: t.sp.xl },
  label: {
    ...t.text.onboardingLabel,
    color: t.colors.textMuted,
    marginBottom: t.sp.sm,
  },
  done: { marginTop: t.sp.xs },
}));
