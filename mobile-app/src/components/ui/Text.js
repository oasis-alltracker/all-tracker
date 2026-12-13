import React from "react";
import { Text as RNText, TextInput as RNTextInput } from "react-native";
import { MAX_FONT_SCALE } from "../../theme/typography";

// Text and TextInput for every relaunch screen (readability pass, 2026-12-13).
// They follow the phone's text-size setting up to MAX_FONT_SCALE, so layouts
// hold. React 19 ignores Text.defaultProps, so the cap has to live here.
// Use these instead of React Native's; unitTests/readability.test.mjs fails
// if a relaunch file imports Text or TextInput from "react-native".
//
// Every prop passes through, ref included (React 19 passes ref as a prop).
// A screen can still pass its own maxFontSizeMultiplier.
//
// Animated text: wrap these, never Animated.Text, e.g.
//   const AnimatedText = Animated.createAnimatedComponent(Text);

export function Text({ maxFontSizeMultiplier = MAX_FONT_SCALE, ...rest }) {
  return <RNText maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} />;
}

export function TextInput({ maxFontSizeMultiplier = MAX_FONT_SCALE, ...rest }) {
  return <RNTextInput maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} />;
}
