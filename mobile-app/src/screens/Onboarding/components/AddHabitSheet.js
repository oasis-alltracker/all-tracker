import React, { useEffect, useRef, useState } from "react";
import { Keyboard, View } from "react-native";
import { Text, TextInput } from "../../../components/ui/Text";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { makeStyles, useOasisTheme } from "../../../theme";
import { CUSTOM_HABIT_EMOJI } from "../../../theme/habits";
import {
  BottomSheet,
  PressableScale,
  PrimaryButton,
  SecondaryTextButton,
  TextField,
} from "../../../components/ui";
import { lastEmoji } from "../../../utils/emoji";
import {
  KEYBOARD_TIMING,
  useKeyboardVisible,
} from "../../../utils/useKeyboardVisible";
import { copy } from "../copy";

// "+ Add your own" (Habits Onboarding Spec: name plus an emoji picker).
// The curated grid sits in the sheet's tray, so the keyboard slides up over it.
// When the keyboard closes the grid is there again if no icon was picked;
// otherwise "Choose an icon" brings it back. The icon and the grid's "+" both
// turn the icon into an input that takes any emoji from the phone's own
// keyboard (decided 2026-11-18); tapping the icon while the keyboard is up
// closes it. With no icon picked, the habit gets the neutral ✦.
export default function AddHabitSheet({ visible, onClose, onAdd }) {
  const t = useOasisTheme();
  const styles = useStyles();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState(null);
  const [gridOpen, setGridOpen] = useState(true); // whenever the keyboard is down
  const [typingEmoji, setTypingEmoji] = useState(false); // the icon is an input
  const keyboard = useKeyboardVisible();
  const showGrid = gridOpen && !keyboard;

  const fade = useSharedValue(1); // the grid's opacity
  useEffect(() => {
    fade.value = withTiming(showGrid ? 1 : 0, showGrid ? KEYBOARD_TIMING : FADE);
  }, [showGrid, fade]);
  const gridStyle = useAnimatedStyle(() => ({ opacity: fade.value }));

  // Fades the grid on touch, so it's gone before the keyboard arrives. If no
  // keyboard follows (e.g. the touch became a swipe), it comes back.
  const keyboardUp = useRef(false);
  keyboardUp.current = keyboard;
  const fadeTimer = useRef(null);
  useEffect(() => () => clearTimeout(fadeTimer.current), [showGrid]);
  const fadeGridEarly = () => {
    if (!showGrid) return;
    fade.value = withTiming(0, FADE);
    clearTimeout(fadeTimer.current);
    fadeTimer.current = setTimeout(() => {
      if (!keyboardUp.current) fade.value = withTiming(1, KEYBOARD_TIMING);
    }, 600);
  };

  // Decide what's under the keyboard while it's still up, so the sheet heads
  // straight to the right place when it closes.
  useEffect(() => {
    if (keyboard) setGridOpen(typingEmoji || !emoji);
  }, [keyboard]);

  const icon = emoji ?? copy.habits.customEmoji;
  const canAdd = name.trim() !== "";

  const reset = () => {
    setName("");
    setEmoji(null);
    setGridOpen(true);
    setTypingEmoji(false);
  };

  const add = () => {
    if (!canAdd) return;
    Keyboard.dismiss();
    onAdd({ name: name.trim(), emoji: icon });
  };

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  const openGrid = () => {
    Keyboard.dismiss();
    setGridOpen(true);
  };

  const startTypingEmoji = () => {
    fadeGridEarly();
    setTypingEmoji(true);
  };

  // Switching from the emoji input to the name, keyboard still up.
  const focusName = () => {
    if (keyboardUp.current) setGridOpen(!emoji);
  };

  const grid = (
    <Animated.View
      style={[styles.grid, gridStyle]}
      pointerEvents={showGrid ? "auto" : "none"}
      accessibilityRole="radiogroup"
      accessibilityElementsHidden={!showGrid}
      importantForAccessibility={showGrid ? "auto" : "no-hide-descendants"}
    >
      {rows([...CUSTOM_HABIT_EMOJI, ANY], PER_ROW).map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((e) =>
            e === ANY ? (
              <PressableScale
                key={ANY}
                onPress={startTypingEmoji}
                accessibilityLabel={copy.habits.anyEmoji}
                style={styles.tile}
              >
                <Text style={styles.tileAny}>+</Text>
              </PressableScale>
            ) : (
              <PressableScale
                key={e}
                onPress={() => setEmoji(emoji === e ? null : e)}
                accessibilityRole="radio"
                accessibilityLabel={e}
                accessibilityState={{ checked: emoji === e }}
                style={[styles.tile, emoji === e && styles.tileSelected]}
              >
                <Text style={styles.tileEmoji}>{e}</Text>
              </PressableScale>
            ),
          )}
        </View>
      ))}
    </Animated.View>
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      onHidden={reset}
      title={copy.habits.addOwnTitle}
      tray={grid}
      trayOpen={gridOpen}
    >
      <View style={styles.nameRow}>
        <PressableScale
          onPress={() =>
            keyboard || typingEmoji ? Keyboard.dismiss() : startTypingEmoji()
          }
          accessibilityLabel={copy.habits.anyEmoji}
          style={[styles.icon, typingEmoji && styles.iconActive]}
        >
          {typingEmoji ? (
            // Taps go to the button, not the input: iOS would focus the input
            // again just as the tap is closing the keyboard.
            <View pointerEvents="none">
              <TextInput
                autoFocus
                value=""
                onChangeText={(text) => {
                  const picked = lastEmoji(text);
                  if (!picked) return;
                  setEmoji(picked);
                  setGridOpen(false);
                  Keyboard.dismiss();
                }}
                onBlur={() => setTypingEmoji(false)}
                placeholder={icon}
                placeholderTextColor={t.colors.textMuted}
                caretHidden
                autoCorrect={false}
                accessibilityLabel={copy.habits.anyEmoji}
                style={styles.iconInput}
              />
            </View>
          ) : (
            <Text style={styles.iconEmoji}>{icon}</Text>
          )}
        </PressableScale>
        <TextField
          value={name}
          onChangeText={setName}
          onPressIn={fadeGridEarly}
          onFocus={focusName}
          placeholder={copy.habits.addOwnPlaceholder}
          accessibilityLabel={copy.habits.addOwnPlaceholder}
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={add}
          style={styles.field}
        />
      </View>

      <PrimaryButton
        title={copy.habits.addOwnButton}
        onPress={add}
        disabled={!canAdd}
        style={styles.button}
      />
      <View style={styles.line}>
        {typingEmoji ? (
          <Text style={styles.hint}>{copy.habits.anyEmojiHint}</Text>
        ) : (
          <SecondaryTextButton
            title={copy.habits.iconLabel}
            onPress={openGrid}
          />
        )}
      </View>
    </BottomSheet>
  );
}

const TILE = 36;
const PER_ROW = 8; // 39 curated + the "any emoji" tile = five even rows
const ANY = "any";
const FADE = { duration: 120 };
const GAP = 6;

function rows(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

const useStyles = makeStyles((t) => ({
  nameRow: { flexDirection: "row", gap: 10 },
  icon: {
    width: 48,
    borderRadius: t.radius.item,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: t.colors.surfaceWarm,
    alignItems: "center",
    justifyContent: "center",
  },
  iconActive: { borderColor: t.colors.text },
  iconEmoji: { ...t.text.chipEmoji, color: t.colors.textMuted },
  iconInput: {
    ...t.text.chipEmoji,
    width: 44,
    padding: 0,
    textAlign: "center",
    color: t.colors.text,
  },
  field: { flex: 1 },
  line: { height: 44, marginTop: t.sp.xs, justifyContent: "center" },
  grid: { paddingTop: t.sp.sm, gap: GAP },
  row: { flexDirection: "row", justifyContent: "space-between" },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  tileSelected: {
    borderColor: t.colors.text,
    backgroundColor: t.colors.surfaceWarm,
  },
  tileEmoji: t.text.tileEmoji,
  tileAny: { ...t.text.tileEmoji, color: t.colors.textMuted },
  hint: {
    ...t.text.small,
    color: t.colors.textMuted,
    textAlign: "center",
  },
  button: { marginTop: t.sp.xl },
}));
