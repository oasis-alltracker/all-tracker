import React from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../components/ui/Text";
import { Card, HabitPillRow, SectionLabel } from "../../components/ui";
import { makeStyles, universalCopy, useOasisTheme } from "../../theme";
import { copy } from "./copy";
import { dueLabel, progressLabel, visibleTasks } from "./homeData";

// The Daily Practice card (Master Spec §3, "Option C stacked"): habit pills,
// a divider, then up to three tasks. Tapping the card opens the full screen;
// a task's checkbox ticks it right here.
//
//   season        the season's config
//   habits, tasks from homeData.js. null while not loaded: that part is left
//                 out rather than shown as empty
//   ticked        keys of the tasks showing a tick (they leave after ~2 s)
//   today         the app day
//   onOpen, onToggleTask(task)
export default function PracticeCard({
  season,
  habits,
  tasks,
  ticked = [],
  today,
  onOpen,
  onToggleTask,
}) {
  const t = useOasisTheme();
  const styles = useStyles();
  const left = tasks?.filter((task) => !ticked.includes(task.key)).length;
  const progress = progressLabel(habits, left);

  return (
    // Not one VoiceOver element, or the checkboxes inside couldn't be reached.
    // The title is the button that opens the card there.
    <Card gradient={t.practiceGradients[season.key]} onPress={onOpen} accessible={false}>
      <Text style={styles.icon} accessible={false}>✦</Text>
      <Text style={styles.title} accessibilityRole="button">
        {season.practiceTitle}
      </Text>
      {progress ? <Text style={styles.sub}>{progress}</Text> : null}

      {habits ? (
        <View style={styles.section}>
          <SectionLabel style={styles.label}>{copy.practice.habitsLabel}</SectionLabel>
          {habits.length ? (
            <HabitPillRow habits={habits} />
          ) : (
            <Text style={styles.empty}>{universalCopy.emptyHabits}</Text>
          )}
        </View>
      ) : null}
      {habits && tasks ? <View style={styles.divider} /> : null}
      {tasks ? (
        <View style={!habits && styles.section}>
          <SectionLabel style={styles.label}>{copy.practice.tasksLabel}</SectionLabel>
          {tasks.length ? (
            <View style={styles.tasks}>
              {visibleTasks(tasks).map((task) => (
                <TaskRow
                  key={task.key}
                  task={task}
                  done={ticked.includes(task.key)}
                  today={today}
                  onToggle={() => onToggleTask?.(task)}
                />
              ))}
            </View>
          ) : (
            <Text style={styles.empty}>{season.emptyTasks}</Text>
          )}
        </View>
      ) : null}
    </Card>
  );
}

function TaskRow({ task, done, today, onToggle }) {
  const styles = useStyles();
  const due = dueLabel(task.due, today);
  return (
    <View style={styles.task}>
      <Pressable
        onPress={onToggle}
        hitSlop={TOUCH_SLOP}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={task.name}
        style={styles.checkArea}
      >
        <View style={[styles.check, done && styles.checkDone]}>
          {done ? <Text style={styles.checkMark}>✓</Text> : null}
        </View>
      </Pressable>
      <Text style={[styles.taskName, done && styles.taskNameDone]} numberOfLines={1}>
        {task.name}
      </Text>
      {due ? <Text style={[styles.due, styles[due.tone]]}>{due.text}</Text> : null}
      {task.recurring ? (
        <Text style={styles.due} accessibilityLabel={copy.practice.repeats}>
          ↻
        </Text>
      ) : null}
    </View>
  );
}

// Rows are 39pt, 5pt apart. The slop makes each checkbox's touch area 44pt
// square without two of them overlapping.
const ROW_HEIGHT = 39;
const ROW_GAP = 5;
const TOUCH_SLOP = { top: ROW_GAP / 2, bottom: ROW_GAP / 2 };

const useStyles = makeStyles((t) => ({
  icon: { ...t.text.cardIcon, color: t.colors.text, marginBottom: 6 },
  title: { ...t.text.cardTitle, color: t.colors.text, marginBottom: 3 },
  sub: { ...t.text.cardSub, color: t.colors.textMuted },
  section: { marginTop: t.sp.md },
  label: { marginBottom: 6 },
  empty: { ...t.text.seasonalCopy, color: t.colors.textMuted },
  // A see-through line, so it shows on every season's gradient
  divider: {
    height: 1,
    marginTop: t.sp.md,
    marginBottom: 10,
    backgroundColor: t.colors.text,
    opacity: 0.07,
  },
  tasks: { gap: ROW_GAP },
  task: {
    minHeight: ROW_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: t.sp.sm,
    paddingRight: t.sp.md,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.sm,
  },
  checkArea: {
    width: 44,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    marginRight: -t.sp.sm, // the 44pt box is wider than the check it holds
  },
  check: {
    width: 18,
    height: 18,
    borderRadius: t.radius.xs,
    borderWidth: 1.5,
    borderColor: t.colors.dotIdle,
    alignItems: "center",
    justifyContent: "center",
  },
  checkDone: {
    backgroundColor: t.colors.fulfilledBg,
    borderColor: t.colors.fulfilledBorder,
  },
  checkMark: { ...t.text.fulfilledCheck, color: t.colors.fulfilledText },
  taskName: { ...t.text.small, flex: 1, color: t.colors.text },
  taskNameDone: { color: t.colors.textMuted },
  due: { ...t.text.taskDate, color: t.colors.textMuted },
  later: {},
  today: { ...t.text.taskDateStrong, color: t.colors.text },
  pastDue: { ...t.text.taskDateStrong, color: t.colors.overdue },
}));
