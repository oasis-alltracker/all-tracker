// Screenshot harness for the Oasis mobile app (web build only).
// build-web.sh copies this folder to mobile-app/screenshot-harness/ in a CI
// checkout or a throwaway copy and makes it the app's entry point there, which
// is why the imports below start with ../src. The real app never loads it.
// It renders real screens from the code base, picked by the page's query
// string, inside the same providers App.js uses:
//   ?view=gallery                      design system gallery (src/dev)
//   ?view=onboarding                   the real onboarding flow, driven by clicks
//   ?view=closing&season=building&habits=3&tasks=2&journal=1&intention=...
//                                      the closing screen with those counts
//                                      (the real flow only reaches it after a
//                                      backend save, which capture blocks)
//   ?view=home&season=building&name=Maya&intention=...&menu=1
//                                      the home screen with that user record;
//                                      menu=1 opens the menu sheet
// Add a case below when a new screen (Home, Journal...) is built.
import "react-native-gesture-handler";
import React from "react";
import { Text, View } from "react-native";
import { registerRootComponent } from "expo";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { ThemeProvider } from "../src/contexts/ThemeProvider";
import { fontAssets, getSeason } from "../src/theme";

Text.defaultProps = { maxFontSizeMultiplier: 1.0 };

const params = new URLSearchParams(
  typeof window !== "undefined" ? window.location.search : "",
);

function Screen() {
  const view = params.get("view") || "gallery";
  if (view === "gallery") {
    const DesignGallery = require("../src/dev/DesignGallery").default;
    return <DesignGallery />;
  }
  if (view === "onboarding") {
    const OnboardingFlow =
      require("../src/screens/Onboarding/OnboardingFlow").default;
    return <OnboardingFlow />;
  }
  if (view === "closing") {
    const ClosingStep =
      require("../src/screens/Onboarding/steps/ClosingStep").default;
    const n = (k) => Number(params.get(k) || 0);
    return (
      <ClosingStep
        season={getSeason(params.get("season") || "building")}
        saved={{ habits: n("habits"), tasks: n("tasks"), journal: !!n("journal") }}
        intention={params.get("intention") || ""}
        progress={0.95}
        onDone={() => {}}
      />
    );
  }
  if (view === "home") {
    const HomeView = require("../src/screens/Home/HomeView").default;
    const HomeMenuSheet = require("../src/screens/Home/HomeMenuSheet").default;
    return (
      <>
        <HomeView
          name={params.get("name") || "Maya"}
          season={params.get("season") || "building"}
          intention={params.get("intention") || ""}
          now={new Date()}
          onOpen={() => {}}
          onOpenMenu={() => {}}
        />
        <HomeMenuSheet visible={params.get("menu") === "1"} onClose={() => {}} />
      </>
    );
  }
  return <Text>Unknown view: {view}</Text>;
}

function Harness() {
  const [loaded, error] = useFonts({
    Quicksand: require("../src/assets/fonts/Quicksand-Regular.ttf"),
    "Quicksand-SemiBold": require("../src/assets/fonts/Quicksand-SemiBold.ttf"),
    ...fontAssets,
  });
  if (!loaded && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <SafeAreaProvider>
          <View style={{ flex: 1 }} nativeID="harness-ready">
            <Screen />
          </View>
          <Toast position="top" topOffset={60} visibilityTime={2500} />
        </SafeAreaProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

registerRootComponent(Harness);
