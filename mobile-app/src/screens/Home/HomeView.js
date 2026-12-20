import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../../components/ui/Text";
import { FulfillmentCard, SeasonBadge } from "../../components/ui";
import { getSeason, makeStyles, universalCopy } from "../../theme";
import { greetingFor, greetingLine } from "../../utils/greeting";
import { copy } from "./copy";
import PracticeCard from "./PracticeCard";

// The relaunch home screen (Home Screen Spec; Master Spec §3), drawn from
// props only so the screenshot harness can render it without a backend.
// Visual reference: docs/oasis_homescreen_final.html.
//
// Fixed structure in every season: greeting, Daily Practice, Nutrition |
// Fitness, Journal. The season changes copy and the Daily Practice gradient,
// never the layout.
//
//   name, season, intention   from the user record. The intention replaces the
//                             greeting's seasonal line (thesis_alignment.md)
//   now                       for "Good morning / afternoon / evening"
//   data                      from useHomeData: { day, habits, tasks, journal,
//                             nutrition, fitness }. nutrition is the line to
//                             show once something is logged, or null
//   ticked, onToggleTask      see PracticeCard
//   onOpen(section)           "practice" | "nutrition" | "fitness" | "journal"
//   onOpenMenu
export default function HomeView({
  name,
  season: seasonKey,
  intention,
  now = new Date(),
  data,
  ticked,
  onToggleTask,
  onOpen,
  onOpenMenu,
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const season = getSeason(seasonKey);
  const line = greetingLine(season.greeting, intention);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.greeting}>
        <View style={styles.greetingLeft}>
          <View style={styles.avatar} accessible={false}>
            <Text style={styles.avatarEmoji}>🌿</Text>
          </View>
          <View style={styles.greetingText}>
            <Text style={styles.greetingName} accessibilityRole="header">
              {greetingFor(name, now)}
            </Text>
            <Text style={styles.greetingLine}>{line}</Text>
            <SeasonBadge season={season.key} />
          </View>
        </View>
        <Pressable
          onPress={onOpenMenu}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={copy.menu.open}
          style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}
        >
          <View style={styles.menuLine} />
          <View style={styles.menuLine} />
          <View style={styles.menuLine} />
        </Pressable>
      </View>
      <View style={styles.divider} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.cards,
          { paddingBottom: Math.max(28, insets.bottom) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <PracticeCard
          season={season}
          habits={data.habits}
          tasks={data.tasks}
          ticked={ticked}
          today={data.day}
          onOpen={() => onOpen?.("practice")}
          onToggleTask={onToggleTask}
        />

        <View style={styles.row}>
          <FulfillmentCard
            icon="🌿"
            title={copy.nutrition.title}
            gradient="nutrition"
            fulfilled={!!data.nutrition}
            fulfilledText={data.nutrition}
            onPress={() => onOpen?.("nutrition")}
            style={styles.half}
          >
            <Text style={styles.sub}>{season.nutritionUnfulfilled}</Text>
          </FulfillmentCard>
          <FulfillmentCard
            icon="◈"
            title={copy.fitness.title}
            gradient="fitness"
            fulfilled={data.fitness}
            fulfilledText={universalCopy.fitnessFulfilled}
            onPress={() => onOpen?.("fitness")}
            style={styles.half}
          >
            <Text style={styles.sub}>{season.fitnessUnfulfilled}</Text>
          </FulfillmentCard>
        </View>

        <FulfillmentCard
          icon="◎"
          title={copy.journal.title}
          gradient="journal"
          fulfilled={data.journal}
          fulfilledText={universalCopy.journalFulfilled}
          onPress={() => onOpen?.("journal")}
        >
          <Text style={styles.prompt}>{copy.journal.prompt(season.journalPrompt)}</Text>
        </FulfillmentCard>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.background },
  // Home mock .greeting: 18px 24px 0
  greeting: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: t.sp.md,
    paddingTop: 18,
    paddingHorizontal: t.sp.xxl,
  },
  greetingLeft: { flex: 1, flexDirection: "row", alignItems: "flex-start", gap: t.sp.md },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginTop: 3,
    backgroundColor: t.colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarEmoji: t.text.avatarEmoji,
  greetingText: { flex: 1, gap: 5 },
  greetingName: { ...t.text.greetingName, color: t.colors.text },
  greetingLine: { ...t.text.seasonalCopy, color: t.colors.textMuted },
  // 38pt white circle with three lines; hitSlop makes the touch area 50pt
  menuButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    marginTop: 3,
    backgroundColor: t.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    ...t.shadow.card,
  },
  menuLine: { width: 15, height: 1.5, borderRadius: 1, backgroundColor: t.colors.text },
  pressed: { opacity: 0.6 },
  divider: {
    height: 1,
    marginTop: t.sp.lg,
    marginHorizontal: t.sp.xxl,
    backgroundColor: t.colors.border,
    opacity: 0.5,
  },
  scroll: { flex: 1 },
  // Home mock .cards: 14px 18px 28px, 11px between cards
  cards: { paddingTop: 14, paddingHorizontal: 18, gap: 11 },
  row: { flexDirection: "row", gap: 11 },
  half: { flex: 1 },
  sub: { ...t.text.cardSub, color: t.colors.textMuted },
  prompt: { ...t.text.cardPrompt, color: t.colors.textMuted, marginTop: 9 },
}));
