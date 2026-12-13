import React from "react";
import { View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { makeStyles } from "../../../theme";
import { PressableScale } from "../../../components/ui";

// Two-column grid of habit chips (mock .habit-grid), used on the habits step
// and in the "See all habits" sheet.
//
//   habits      [{ name, emoji }]
//   isSelected  (habit) => bool
//   onToggle    (habit) => void
//   full        the cap is reached: unselected chips dim and can't be picked
//   compact     tighter chips (StepLayout compact mode)
export default function HabitGrid({
  habits,
  isSelected,
  onToggle,
  full,
  compact,
}) {
  const styles = useStyles();

  return (
    <View style={[styles.grid, compact && styles.gridCompact]}>
      {pairs(habits).map((row) => (
        <View key={row[0].name} style={styles.row}>
          {row.map((habit) => {
            const selected = isSelected(habit);
            const dimmed = full && !selected;
            return (
              <PressableScale
                key={habit.name}
                onPress={() => onToggle(habit)}
                disabled={dimmed}
                accessibilityRole="checkbox"
                accessibilityLabel={habit.name}
                accessibilityState={{ checked: selected, disabled: dimmed }}
                style={[
                  styles.chip,
                  compact && styles.chipCompact,
                  selected && styles.chipSelected,
                  dimmed && styles.chipDimmed,
                ]}
              >
                <Text style={styles.emoji}>{habit.emoji}</Text>
                <Text style={styles.name} numberOfLines={2}>
                  {habit.name}
                </Text>
              </PressableScale>
            );
          })}
          {row.length === 1 ? <View style={styles.filler} /> : null}
        </View>
      ))}
    </View>
  );
}

function pairs(items) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return rows;
}

const useStyles = makeStyles((t) => ({
  grid: { gap: 10 },
  gridCompact: { gap: 6 },
  row: { flexDirection: "row", gap: 10 },
  chip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: t.colors.surface,
    borderWidth: 1.5,
    borderColor: t.colors.border,
    borderRadius: t.radius.item,
    padding: 14,
    boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
  },
  chipCompact: { paddingVertical: t.sp.sm },
  chipSelected: {
    borderColor: t.colors.text,
    backgroundColor: t.colors.surfaceWarm,
  },
  chipDimmed: { opacity: 0.4 },
  filler: { flex: 1 },
  emoji: t.text.chipEmoji,
  name: { ...t.text.chipLabel, color: t.colors.text, flexShrink: 1 },
}));
