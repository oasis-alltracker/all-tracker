import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { getSeason, makeStyles } from "../../../theme";
import {
  PrimaryButton,
  SeasonBadge,
  SecondaryTextButton,
  TextField,
} from "../../../components/ui";
import { greetingFor } from "../../../utils/greeting";
import StepLayout, { StepHeader } from "../components/StepLayout";
import { copy, intentionQuestion } from "../copy";

// Season intention (thesis_alignment.md, "Season intention"): one optional line
// in the user's own words, shown under their name on home. Follows the journal
// step in every season.
export const MAX_INTENTION_LENGTH = 40; // matches the backend's limit

export default function IntentionStep({
  season, // season key
  name,
  journalText,
  intention,
  setIntention,
  progress,
  onBack,
  onEditEntry,
  onNext,
  onSkip,
  saving,
}) {
  const styles = useStyles();
  const { greeting, onboarding } = getSeason(season);
  const wrote = journalText.trim();
  const line = intention.trim();

  // One example, picked at random each visit. It never changes while open.
  const [example] = useState(() => {
    const examples = onboarding.intentionExamples;
    return examples[Math.floor(Math.random() * examples.length)];
  });

  return (
    <StepLayout
      progress={progress}
      onBack={onBack}
      glide
      footer={
        <PrimaryButton
          title={copy.intention.button}
          onPress={onNext}
          disabled={!line}
          loading={saving}
        />
      }
      footerExtra={
        <SecondaryTextButton
          title={copy.skip}
          onPress={onSkip}
          disabled={saving}
          style={styles.skip}
        />
      }
    >
      {({ compact }) => (
        <>
          {wrote ? (
            <View style={styles.wrote}>
              <View style={styles.wroteHead}>
                <Text style={styles.label}>{copy.intention.wroteLabel}</Text>
                <Pressable
                  onPress={onEditEntry}
                  disabled={saving}
                  hitSlop={14}
                  accessibilityRole="button"
                  style={({ pressed }) => pressed && styles.pressed}
                >
                  <Text style={styles.edit}>{copy.intention.edit}</Text>
                </Pressable>
              </View>
              <Text style={styles.wroteText} numberOfLines={2}>
                {wrote}
              </Text>
            </View>
          ) : null}

          <StepHeader
            label={copy.intention.label}
            question={intentionQuestion(wrote !== "")}
            tight={!!wrote} // only when the card sits above it
          />
          <Text style={[styles.subtext, compact && styles.subtextShort]}>
            {copy.intention.subtext}
          </Text>

          <TextField
            value={intention}
            onChangeText={setIntention}
            placeholder={copy.intention.example(example)}
            accessibilityLabel={copy.intention.label}
            maxLength={MAX_INTENTION_LENGTH}
            returnKeyType="done"
            editable={!saving}
          />
          <Text style={styles.counter}>
            {intention.length} / {MAX_INTENTION_LENGTH}
          </Text>

          <Text style={[styles.label, styles.previewLabel]}>
            {copy.intention.previewLabel}
          </Text>
          <View style={[styles.preview, compact && styles.previewShort]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarEmoji}>🌿</Text>
            </View>
            <View style={styles.greeting}>
              <Text style={styles.greetingName}>{greetingFor(name)}</Text>
              <Text style={styles.greetingLine}>{line || greeting}</Text>
              <SeasonBadge season={season} />
            </View>
          </View>
        </>
      )}
    </StepLayout>
  );
}

const useStyles = makeStyles((t) => ({
  skip: { marginTop: t.sp.sm },
  wrote: {
    marginTop: t.sp.sm,
    backgroundColor: t.colors.surfaceWarm,
    borderRadius: t.radius.item,
    paddingVertical: t.sp.md,
    paddingHorizontal: t.sp.lg,
  },
  wroteHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: t.sp.xs,
  },
  wroteText: { ...t.text.onboardingHelper, color: t.colors.text },
  edit: { ...t.text.bodyLight, color: t.colors.textMuted },
  pressed: { opacity: 0.5 },
  label: { ...t.text.sectionLabel, color: t.colors.textMuted },
  subtext: {
    ...t.text.bodyLight,
    color: t.colors.textMuted,
    marginBottom: t.sp.lg,
  },
  subtextShort: { marginBottom: t.sp.sm },
  counter: {
    ...t.text.small,
    color: t.colors.textMuted,
    alignSelf: "flex-end",
    marginTop: t.sp.xs,
  },
  previewLabel: { marginTop: t.sp.sm, marginBottom: t.sp.sm },
  // The home greeting (oasis_homescreen_final.html, .greeting), on a card.
  preview: {
    flexDirection: "row",
    gap: t.sp.md,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    padding: t.sp.lg,
    ...t.shadow.card,
  },
  previewShort: { padding: 10 },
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
  greeting: { flex: 1, gap: 5 },
  greetingName: { ...t.text.greetingName, color: t.colors.text },
  greetingLine: { ...t.text.seasonalCopy, color: t.colors.textMuted },
}));
