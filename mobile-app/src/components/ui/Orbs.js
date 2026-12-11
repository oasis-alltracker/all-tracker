import React from "react";
import { StyleSheet, View } from "react-native";
import { useOasisTheme } from "../../theme";

// Soft colour orbs behind a full screen (oasis_onboarding_flow.html
// #screen-welcome). Radial gradients fade each one out to transparent; where
// unsupported they simply don't draw.
//
//   arrangement  "welcome" (the mock's) or "landing" (its mirror, so the two
//                screens, a few steps apart, don't look like copies)
const ARRANGEMENTS = {
  welcome: [
    { color: 0, size: 300, at: { top: -80, left: -60 } },
    { color: 1, size: 250, at: { bottom: 100, right: -60 } },
    { color: 2, size: 200, at: { bottom: -40, left: 40 } },
  ],
  landing: [
    { color: 1, size: 340, at: { top: -110, right: -90 } },
    { color: 2, size: 240, at: { top: 190, left: -110 } },
    { color: 0, size: 320, at: { bottom: -110, right: -50 } },
  ],
};

export default function Orbs({ arrangement = "welcome" }) {
  const { orbs } = useOasisTheme().onboarding;
  return (
    <View style={styles.fill} pointerEvents="none">
      {ARRANGEMENTS[arrangement].map(({ color, size, at }) => (
        <View
          key={color}
          style={[
            styles.orb,
            {
              width: size,
              height: size,
              experimental_backgroundImage: `radial-gradient(circle, ${orbs[color]} 0%, ${orbs[color]}00 70%)`,
            },
            at,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, overflow: "hidden" },
  orb: { position: "absolute", opacity: 0.5 },
});
