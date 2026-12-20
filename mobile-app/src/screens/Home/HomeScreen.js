import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useOasisTheme } from "../../theme";
import navigationService from "../../navigators/navigationService";
import { CARD_ROUTES } from "../../navigators/mainRoutes";
import HomeView from "./HomeView";
import HomeMenuSheet from "./HomeMenuSheet";
import useHomeData from "./useHomeData";

// Home: loads everything through useHomeData and hands it to HomeView.
export default function HomeScreen({ navigation }) {
  const t = useOasisTheme();
  const { user, now, data, ticked, toggleTask } = useHomeData(navigation);
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) {
    return (
      <View style={[styles.loading, { backgroundColor: t.colors.background }]}>
        <ActivityIndicator color={t.colors.textMuted} />
      </View>
    );
  }

  return (
    <>
      <HomeView
        name={user.name}
        season={user.season}
        intention={user.intention}
        now={now}
        data={data}
        ticked={ticked}
        onToggleTask={toggleTask}
        onOpen={(section) => navigation.navigate(CARD_ROUTES[section])}
        onOpenMenu={() => setMenuOpen(true)}
      />
      <HomeMenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onSelect={(item) => {
          if (item === "settings") navigationService.navigate("settings");
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
});
