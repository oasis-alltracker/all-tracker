import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";

// Close to the iOS keyboard's own motion. Anything that moves with the keyboard
// shares it, so the pieces travel together.
export const KEYBOARD_TIMING = {
  duration: 380,
  easing: Easing.bezier(0.38, 0.7, 0.125, 1),
};

// iOS can announce a keyboard and then, a moment later, a taller one (e.g. with
// the suggestions bar). Moving to the tallest seen so far avoids a second jump,
// and keeps things still when switching between fields. Short "keyboards" (the
// bar shown with a hardware keyboard) are left alone.
const FULL_KEYBOARD = 150;
let tallest = 0;
export function steadyKeyboardHeight(height) {
  if (height < FULL_KEYBOARD) return height;
  tallest = Math.max(tallest, height);
  return tallest;
}
// Listens from launch, so keyboards on earlier screens count too.
if (Platform.OS === "ios") {
  Keyboard.addListener("keyboardWillShow", (e) =>
    steadyKeyboardHeight(e.endCoordinates.height),
  );
}

// The keyboard's height as a shared value that moves with it (0 when closed).
// iOS only: Android moves the window itself, so it stays 0 there.
export function useKeyboardHeight() {
  const height = useSharedValue(0);
  useEffect(() => {
    if (Platform.OS !== "ios") return undefined;
    const subs = [
      Keyboard.addListener("keyboardWillShow", (e) => {
        height.value = withTiming(
          steadyKeyboardHeight(e.endCoordinates.height),
          KEYBOARD_TIMING,
        );
      }),
      Keyboard.addListener("keyboardWillHide", () => {
        height.value = withTiming(0, KEYBOARD_TIMING);
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [height]);
  return height;
}

// True while the keyboard is up.
export function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    // iOS "will" events let the layout change in step with the keyboard.
    const show = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hide = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const subs = [
      Keyboard.addListener(show, () => setVisible(true)),
      Keyboard.addListener(hide, () => setVisible(false)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return visible;
}
