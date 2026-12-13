import React, { createContext, useContext, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "../../../components/ui/Text";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { makeStyles } from "../../../theme";
import {
  useKeyboardHeight,
  useKeyboardVisible,
} from "../../../utils/useKeyboardVisible";

// Frame shared by the onboarding steps (oasis_onboarding_flow.html): thin
// progress bar, muted "←" back, content, footer buttons pinned to the bottom
// and kept above the keyboard.
//
// Steps are designed to fit without scrolling (decided 2026-11-16):
//   · `compact`: tighter spacing, never above a step's header (the gap
//     under the back arrow is the same on every step). On from the start on short screens (iPhone
//     SE class); on any other phone it switches on the first time the step's
//     content is measured taller than the space (e.g. the season list on an
//     iPhone 13), and stays on so the layout can't flip back and forth
//   · while the keyboard is up, headers drop their label and guidance
//     (`keyboard`), so the field and Continue stay in view
//   · only if a step still can't fit once compact (very large accessibility
//     text, the longest copy on the smallest phones) does it quietly scroll
//     instead of cutting content off.
//
//   progress                 0–1 fill of the bar; omit for no bar (the sign-in screens)
//   onBack                   omit to hide the arrow (its space is kept so content doesn't jump)
//   footer                   the step's buttons
//   keyboardFooter           buttons to show instead of `footer` while the keyboard is up
//                            (tasks: "Done" closes the keyboard, then Continue returns)
//   footerExtra              a quieter button under the footer ("Skip for now")
//   glide                    for steps with one short field: the page isn't rearranged
//                            for the keyboard. The footer glides up with it, and the
//                            content only as far as it needs to stay clear of the
//                            footer. footerExtra is left behind the keyboard
//   ignoreKeyboard           for steps that only type inside a sheet. Otherwise the step
//                            would rearrange itself behind the sheet, and the layout
//                            animation KeyboardAvoidingView sets off is app-wide, so it
//                            would make the sheet jump too
//   snugBottom               when compact, drop the blank strip above the buttons. For
//                            steps whose last row already has space in it (the Habits
//                            links, 44pt tall around one line of text)
//   children                 nodes, or ({ compact, keyboard }) => nodes
const SHORT_SCREEN_HEIGHT = 740;

const StepLayoutContext = createContext({ compact: false, keyboard: false });

// { compact, keyboard } for components rendered inside StepLayout.
export function useStepLayout() {
  return useContext(StepLayoutContext);
}

export default function StepLayout({
  progress,
  onBack,
  footer,
  keyboardFooter,
  footerExtra,
  glide = false,
  ignoreKeyboard = false,
  snugBottom = false,
  children,
}) {
  const styles = useStyles();
  const short = useWindowDimensions().height < SHORT_SCREEN_HEIGHT;
  const glides = glide && Platform.OS === "ios";
  const still = ignoreKeyboard || glides; // the step doesn't rearrange itself
  const keyboard = useKeyboardVisible() && !still;

  const { bottom } = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [naturalHeight, setNaturalHeight] = useState(0); // glide: unstretched
  const [extraHeight, setExtraHeight] = useState(0);

  const overflows = viewportHeight > 0 && contentHeight > viewportHeight + 1;

  // Latch compact on the first real overflow. Ignored while the keyboard is
  // up, since the keyboard (not the content) is what shrinks the space then.
  const [overflowed, setOverflowed] = useState(false);
  useEffect(() => {
    if (overflows && !keyboard && !overflowed) setOverflowed(true);
  }, [overflows, keyboard, overflowed]);
  const compact = short || overflowed;
  // Blank space under the content, above the buttons. With `snugBottom` it
  // goes when compact (decided 2026-12-13): nothing on screen shrinks.
  const contentBottom = compact && snugBottom ? 0 : CONTENT_BOTTOM;

  // Buttons sit lower than the full safe area, still clear of the home
  // indicator (decided 2026-12-13, to give the steps more room).
  const bottomGap = bottom - Math.min(bottom, FOOTER_DROP);
  const covered = bottomGap + (footerExtra ? extraHeight : 0);
  const footerStyle = useAnimatedStyle(() => {
    const lift = glides ? Math.max(0, keyboardHeight.value - covered) : 0;
    return { transform: [{ translateY: -lift }] };
  });
  const spare = viewportHeight - naturalHeight - contentBottom;
  const contentStyle = useAnimatedStyle(() => {
    const lift = glides ? Math.max(0, keyboardHeight.value - covered) : 0;
    const shift = Math.max(0, Math.min(lift, lift - spare));
    return { transform: [{ translateY: -shift }] };
  });

  const layout = { compact, keyboard };
  const body = typeof children === "function" ? children(layout) : children;
  const shownFooter = keyboard && keyboardFooter ? keyboardFooter : footer;

  return (
    <StepLayoutContext.Provider value={layout}>
      <SafeAreaView
        edges={["top"]}
        style={[styles.screen, { paddingBottom: bottomGap }]}
      >
        {progress !== undefined ? (
          <View style={styles.track}>
            <View
              style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]}
            />
          </View>
        ) : null}
        <View style={styles.backRow}>
          {onBack ? (
            <Pressable
              onPress={onBack}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Text style={styles.back}>←</Text>
            </Pressable>
          ) : null}
        </View>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          enabled={!still}
        >
          <ScrollView
            style={styles.flex}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: contentBottom },
            ]}
            scrollEnabled={overflows}
            bounces={false}
            showsVerticalScrollIndicator={overflows}
            keyboardShouldPersistTaps="handled"
            onLayout={(e) => setViewportHeight(e.nativeEvent.layout.height)}
            onContentSizeChange={(w, h) => setContentHeight(h)}
          >
            {glides ? (
              <Animated.View
                style={contentStyle}
                onLayout={(e) => setNaturalHeight(e.nativeEvent.layout.height)}
              >
                {body}
              </Animated.View>
            ) : (
              body
            )}
          </ScrollView>
          {shownFooter ? (
            <Animated.View
              style={[
                styles.footer,
                compact && styles.footerShort,
                footerStyle,
              ]}
            >
              {shownFooter}
              {footerExtra ? (
                <View
                  onLayout={(e) => setExtraHeight(e.nativeEvent.layout.height)}
                >
                  {footerExtra}
                </View>
              ) : null}
            </Animated.View>
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </StepLayoutContext.Provider>
  );
}

// Label, serif question and optional guidance note at the top of a step.
// While the keyboard is up the label and guidance step aside; with
// `hideWithKeyboard` the whole header does (the journal's writing focus).
export function StepHeader({
  label,
  question,
  guidance,
  hideWithKeyboard = false,
  tight = false, // something sits close above and below it
}) {
  const styles = useStyles();
  const { compact, keyboard } = useStepLayout();
  if (keyboard && hideWithKeyboard) return null;

  return (
    <View
      style={[
        styles.header,
        compact && styles.headerShort,
        keyboard && styles.headerKeyboard,
        tight && styles.headerSnug,
      ]}
    >
      {label && !keyboard ? <Text style={styles.label}>{label}</Text> : null}
      <Text style={styles.question} accessibilityRole="header">
        {question}
      </Text>
      {guidance && !keyboard ? (
        <Text style={[styles.guidance, compact && styles.guidanceShort]}>
          {guidance}
        </Text>
      ) : null}
    </View>
  );
}

const PAD_H = 28; // the mock's screen gutter
const CONTENT_BOTTOM = 16;
const FOOTER_DROP = 16; // how far into the bottom safe area the buttons sit

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.background },
  flex: { flex: 1 },
  track: {
    marginTop: t.sp.lg,
    marginHorizontal: PAD_H,
    height: 3,
    borderRadius: 2,
    backgroundColor: t.colors.border,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 2, backgroundColor: t.colors.text },
  backRow: {
    height: 44,
    paddingTop: t.sp.lg,
    paddingHorizontal: PAD_H,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  back: { ...t.text.navBack, color: t.colors.textMuted },
  pressed: { opacity: 0.5 },
  // flexGrow lets a step fill the screen (e.g. the journal box) when it fits.
  content: { flexGrow: 1, paddingHorizontal: PAD_H },
  footer: {
    paddingHorizontal: PAD_H,
    paddingTop: t.sp.sm,
    paddingBottom: t.sp.lg,
  },
  footerShort: { paddingBottom: t.sp.sm },
  header: { paddingTop: t.sp.xxl, marginBottom: t.sp.xxl },
  headerSnug: { paddingTop: t.sp.lg, marginBottom: t.sp.xs },
  // The gap between the back arrow and the header stays the same on every
  // step (decided 2026-12-13); compact only tightens below the header.
  headerShort: { marginBottom: t.sp.md },
  headerKeyboard: { paddingTop: t.sp.sm, marginBottom: t.sp.lg },
  label: {
    ...t.text.onboardingLabel,
    color: t.colors.textMuted,
    marginBottom: t.sp.sm,
  },
  question: {
    ...t.text.onboardingQuestion,
    color: t.colors.text,
    marginBottom: t.sp.md,
  },
  guidance: {
    ...t.text.onboardingGuidance,
    color: t.colors.textMuted,
    backgroundColor: t.colors.surfaceWarm,
    borderRadius: t.radius.md,
    paddingVertical: t.sp.md,
    paddingHorizontal: 14,
  },
  guidanceShort: { paddingVertical: t.sp.sm },
}));
