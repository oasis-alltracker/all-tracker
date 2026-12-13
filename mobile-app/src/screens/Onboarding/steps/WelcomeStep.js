import React, { useEffect } from "react";
import { View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { makeStyles } from "../../../theme";
import { OasisMark, Orbs, PrimaryButton } from "../../../components/ui";
import { copy } from "../copy";

// O-01 Welcome (Phase 1 "Screen 4"; oasis_onboarding_flow.html #screen-welcome).
// Bridges the Terms screen's coldness into the warmth of what follows.
export default function WelcomeStep({ onNext }) {
  const styles = useStyles();

  // The mark floats up and down 6pt over 4s, as in the mock.
  const float = useSharedValue(0);
  useEffect(() => {
    float.value = withRepeat(
      withTiming(-6, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [float]);
  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: float.value }],
  }));

  return (
    <View style={styles.screen}>
      <Orbs />

      <SafeAreaView edges={["top", "bottom"]} style={styles.content}>
        <Animated.View style={[styles.mark, floatStyle]}>
          <OasisMark />
        </Animated.View>

        <Text style={styles.wordmark} accessibilityRole="header">
          oasis
        </Text>

        <View style={styles.lines}>
          <Text style={styles.line1}>{copy.welcome.line1}</Text>
          <Text style={styles.line2}>{copy.welcome.line2}</Text>
          <Text style={styles.line3}>{copy.welcome.line3}</Text>
        </View>

        <PrimaryButton title={copy.welcome.button} onPress={onNext} />
      </SafeAreaView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.background },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
  },
  mark: { marginBottom: t.sp.xxxl },
  wordmark: {
    ...t.text.welcomeWordmark,
    color: t.colors.text,
    marginBottom: t.sp.xxxl,
  },
  lines: { alignItems: "center", gap: t.sp.sm, marginBottom: 64 },
  line1: { ...t.text.welcomeLine1, color: t.colors.text, textAlign: "center" },
  line2: {
    ...t.text.welcomeLine2,
    color: t.colors.textMuted,
    textAlign: "center",
  },
  line3: {
    ...t.text.welcomeLine3,
    color: t.colors.textMuted,
    textAlign: "center",
    marginTop: t.sp.xs,
  },
}));
