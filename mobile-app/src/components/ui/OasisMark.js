import React from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { makeStyles, useOasisTheme } from "../../theme";

// The leaf mark on its white tile (oasis_onboarding_flow.html #screen-welcome).
//   size  the tile's width; everything scales with it (the mock's is 72)
export default function OasisMark({ size = 72 }) {
  const { mark } = useOasisTheme().onboarding;
  const styles = useStyles();

  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size, borderRadius: size * (22 / 72) },
      ]}
    >
      <Svg width={size / 2} height={size / 2} viewBox="0 0 36 36" fill="none">
        <Circle cx={18} cy={18} r={16} stroke={mark.fill} strokeWidth={1.5} />
        <Path
          d="M18 28 C18 28 10 22 10 16 C10 12 13.5 9 18 9 C22.5 9 26 12 26 16 C26 22 18 28 18 28Z"
          fill={mark.fill}
          stroke={mark.stroke}
          strokeWidth={1}
        />
        <Path
          d="M18 28 C18 28 13 21 13 16 C13 13.2 15.2 11 18 11"
          fill={mark.shade}
        />
        <Line
          x1={18}
          y1={28}
          x2={18}
          y2={32}
          stroke={mark.stroke}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  tile: {
    backgroundColor: t.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 8px 32px rgba(0,0,0,0.08)",
  },
}));
