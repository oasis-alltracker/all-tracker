// Typography (DS-01). The sizes and font names live in textStyles.js;
// this file adds the font files and the size for this phone's width.
import { Dimensions } from "react-native";
import { autoTypeScale, baseText, fonts, scaleText } from "./textStyles";

export * from "./textStyles";

// Passed to useFonts() in App.js.
export const fontAssets = {
  [fonts.serifLight]: require("../assets/fonts/CormorantGaramond-Light.ttf"),
  [fonts.serif]: require("../assets/fonts/CormorantGaramond-Regular.ttf"),
  [fonts.serifLightItalic]: require("../assets/fonts/CormorantGaramond-LightItalic.ttf"),
  [fonts.serifItalic]: require("../assets/fonts/CormorantGaramond-Italic.ttf"),
  [fonts.sansLight]: require("../assets/fonts/DMSans-Light.ttf"),
  [fonts.sans]: require("../assets/fonts/DMSans-Regular.ttf"),
  [fonts.sansMedium]: require("../assets/fonts/DMSans-Medium.ttf"),
};

export const TYPE_SCALE = autoTypeScale(Dimensions.get("window").width);

export const text = scaleText(baseText, TYPE_SCALE);
