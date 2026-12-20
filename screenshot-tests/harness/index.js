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
//   ?view=home&season=building&name=Maya&intention=...&state=...&menu=1
//                                      the home screen with that user record
//                                      and sample habits and tasks; state is
//                                      empty, ticked or done; menu=1 opens the
//                                      menu sheet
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

// What useHomeData would return, built from sample backend records.
function homeData(state) {
  const { buildHabits, buildTasks } = require("../src/screens/Home/homeData");
  const { addDays, appDay } = require("../src/utils/dates");
  const day = appDay();
  const empty = state === "empty";
  const done = state === "done";
  const habit = (name, count, threshold = 1) => ({ SK: name, name, count, threshold, isPositive: true });
  const toDo = (toDoID, name, dateStamp) => ({ toDoID, name, dateStamp });
  return {
    day,
    habits: buildHabits(
      empty ? [] : [habit("Meditate", 1), habit("Drink water", 3, 8), habit("Read", 0), habit("Walk", 1)],
    ),
    tasks: buildTasks(
      empty
        ? []
        : [
            toDo("3", "Plan Sunday's long run with the whole group", addDays(day, 3)),
            toDo("1", "Book the dentist", addDays(day, -4)),
            toDo("4", "Sort the photos", "noDueDate"),
          ],
      empty ? [] : [{ SK: "2", name: "Water the plants", nextDueDate: day, schedule: [1] }],
      day,
    ),
    journal: done,
    nutrition: done ? "1,840 kcal today." : null,
    fitness: done,
  };
}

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
          data={homeData(params.get("state"))}
          ticked={params.get("state") === "ticked" ? ["toDo-1"] : []}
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
