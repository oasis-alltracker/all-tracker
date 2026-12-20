import React, { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "./Text";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { makeStyles, useOasisTheme } from "../../theme";
import {
  KEYBOARD_TIMING,
  steadyKeyboardHeight,
  useKeyboardVisible,
} from "../../utils/useKeyboardVisible";
import { copy } from "./copy";

// BottomSheet (DS-02): the sheet used for tasks, nutrition check-ins, fitness
// logging and the season change. Built on React Native's Modal and Reanimated:
// react-native-modal (first choice, 2026-11-14) flickered on open and close.
// Source: oasis_design_system.html "Bottom Sheet" + the sheets in the
// foundations / nutrition mocks: cream, 28px top corners, 24px side padding,
// 36×4 handle, rgba(0,0,0,0.35) scrim.
//
// While the keyboard is up, tapping outside a field or swiping down only closes
// the keyboard; the next tap or swipe closes the sheet.
//
//   visible     show / hide
//   onClose     called on backdrop tap, swipe down and Android back
//   title       optional Cormorant title; subtitle optional muted line
//   scrollable  true for tall content (e.g. a meal check-in): the body
//               scrolls and the sheet stops at 80% of the screen height, so
//               there's room to tap outside. The handle and title swipe it
//               closed, and so does pulling the list down past its top (iOS)
//   scrollRef   optional ref to the scrollable body
//   tray        optional content at the very bottom that the keyboard slides up
//               over instead of pushing (e.g. an emoji grid), so opening the
//               keyboard is one small move with no resizing. Not for scrollable
//   trayOpen    false drops the tray below the screen edge. While the keyboard
//               is up nothing moves: it decides where the sheet lands after
//   onHidden    optional, after the close animation (e.g. to reset a form, or
//               open the next sheet without the two overlapping)
const OPEN_MS = 400;
const CLOSE_MS = 300;
const KEYBOARD_GAP = 16; // between the content and the keyboard
const SWIPE_DISTANCE = 100;
const SWIPE_VELOCITY = 800;
const PULL_DISTANCE = 60; // past the top of a scrollable sheet

export default function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  scrollable = false,
  scrollRef,
  tray,
  trayOpen = true,
  onHidden,
  children,
  style,
}) {
  const t = useOasisTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const keyboard = useKeyboardVisible();
  // The mocks pad the bottom by 48 to clear the home indicator; use the real
  // inset where it's larger.
  const bottomPad = Math.max(48, insets.bottom + t.sp.xxl);

  const latest = useRef({});
  // Where the sheet rests, as one animated number so nothing can pull against
  // anything else: 0 = the bottom of the screen, negative = raised for the
  // keyboard, positive = lowered to hide a closed tray.
  // (iOS only for the keyboard: Android moves the window itself.)
  const rest = useSharedValue(0);
  const restTarget = useRef(0);
  const keyboardHeight = useRef(0);
  const [trayHeight, setTrayHeight] = useState(0);
  latest.current = { visible, onHidden, trayOpen, trayHeight, bottomPad };

  const settle = () => {
    const { trayOpen, trayHeight, bottomPad } = latest.current;
    // The tray and the bottom padding can both sit behind the keyboard.
    const behind = trayHeight + bottomPad - KEYBOARD_GAP;
    let target = trayOpen ? 0 : trayHeight;
    if (keyboardHeight.current > 0) {
      target = behind - keyboardHeight.current;
      if (trayHeight === 0) target = Math.min(0, target);
    }
    if (target === restTarget.current) return;
    restTarget.current = target;
    rest.value = withTiming(target, KEYBOARD_TIMING);
  };

  useEffect(() => {
    if (Platform.OS !== "ios") return undefined;
    const move = (px) => {
      keyboardHeight.current = px;
      settle();
    };
    const subs = [
      Keyboard.addListener("keyboardWillShow", (e) =>
        move(steadyKeyboardHeight(e.endCoordinates.height)),
      ),
      Keyboard.addListener("keyboardWillHide", () => move(0)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  useEffect(settle, [trayOpen, trayHeight, bottomPad]);

  // Stays mounted through the close animation, after `visible` turns false.
  const [mounted, setMounted] = useState(visible);
  // How far down the sheet sits: 0 = open, `height` = off screen. It starts
  // off screen, so nothing shows before the slide-in begins.
  const offset = useSharedValue(height);

  const slideIn = () => {
    offset.value = withTiming(0, {
      duration: OPEN_MS,
      easing: Easing.out(Easing.cubic),
    });
  };

  const hidden = () => {
    if (latest.current.visible) return; // reopened meanwhile
    setMounted(false);
    latest.current.onHidden?.();
  };

  useEffect(() => {
    if (visible) {
      if (mounted) slideIn(); // reopened while closing
      else {
        offset.value = height;
        setMounted(true); // onShow slides it in
      }
    } else if (mounted) {
      offset.value = withTiming(
        height,
        { duration: CLOSE_MS, easing: Easing.in(Easing.quad) },
        (finished) => {
          "worklet";
          if (finished) scheduleOnRN(hidden);
        },
      );
    }
  }, [visible]);

  const requestClose = () => (keyboard ? Keyboard.dismiss() : onClose());

  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY([-10, 10])
    .onUpdate((e) => {
      if (!keyboard) offset.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (keyboard) {
        Keyboard.dismiss();
      } else if (
        e.translationY > SWIPE_DISTANCE ||
        (e.translationY > 0 && e.velocityY > SWIPE_VELOCITY)
      ) {
        onClose();
      } else {
        slideIn();
      }
    });

  // A scrollable sheet can be too tall to raise, so it gets shorter instead.
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value + (scrollable ? 0 : rest.value) }],
  }));
  const bottomStyle = useAnimatedStyle(() => ({
    paddingBottom: scrollable ? Math.max(0, -rest.value) : 0,
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(offset.value, [0, height], [1, 0], "clamp"),
  }));

  const handle = (
    <View style={styles.handleArea}>
      <View style={styles.handle} accessibilityLabel={copy.closeSheet} />
    </View>
  );

  const header = (
    <>
      {title ? (
        <Text style={[styles.title, !subtitle && styles.titleAlone]}>
          {title}
        </Text>
      ) : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </>
  );

  const sheet = (
    <Animated.View
      style={[styles.sheet, { maxHeight: height * (scrollable ? 0.8 : 0.9) }, style, sheetStyle]}
      accessibilityViewIsModal
    >
      {scrollable ? (
        <>
          <GestureDetector gesture={pan}>
            <View collapsable={false}>
              {handle}
              {header}
            </View>
          </GestureDetector>
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: bottomPad }}
            onScrollEndDrag={(e) => {
              if (e.nativeEvent.contentOffset.y < -PULL_DISTANCE) onClose();
            }}
          >
            {children}
          </ScrollView>
        </>
      ) : (
        <Pressable
          accessible={false}
          onPress={() => Keyboard.dismiss()}
          style={{ paddingBottom: bottomPad }}
        >
          {handle}
          {header}
          {children}
          {tray ? (
            <View onLayout={(e) => setTrayHeight(e.nativeEvent.layout.height)}>
              {tray}
            </View>
          ) : null}
        </Pressable>
      )}
      <View style={styles.underSheet} pointerEvents="none" />
    </Animated.View>
  );

  return (
    <Modal
      visible={mounted}
      transparent
      statusBarTranslucent
      animationType="none"
      onShow={() => {
        if (latest.current.visible) slideIn();
      }}
      onRequestClose={requestClose}
    >
      {/* Gestures inside a Modal need their own root on Android. */}
      <GestureHandlerRootView style={styles.flex}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable
            style={styles.flex}
            onPress={requestClose}
            accessible={false}
          />
        </Animated.View>
        <Animated.View
          pointerEvents="box-none"
          style={[styles.bottom, bottomStyle]}
        >
          {scrollable ? (
            sheet
          ) : (
            <GestureDetector gesture={pan}>{sheet}</GestureDetector>
          )}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: t.colors.scrim },
  bottom: { flex: 1, justifyContent: "flex-end" },
  // Sheet colour below a raised sheet, behind the keyboard.
  underSheet: {
    position: "absolute",
    top: "100%",
    left: 0,
    right: 0,
    height: 500,
    backgroundColor: t.colors.background,
  },
  sheet: {
    backgroundColor: t.colors.background,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    paddingHorizontal: t.sp.xxl,
    flexShrink: 1, // makes room for the keyboard
  },
  // Generous, so the sheet is easy to grab.
  handleArea: { paddingTop: t.sp.md, paddingBottom: t.sp.xl },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: t.colors.border,
    alignSelf: "center",
  },
  title: { ...t.text.sheetTitle, color: t.colors.text, marginBottom: t.sp.xs },
  titleAlone: { marginBottom: t.sp.lg + 2 }, // fitness mock: 18 below a lone title
  subtitle: { ...t.text.small, color: t.colors.textMuted, marginBottom: t.sp.xl },
}));
