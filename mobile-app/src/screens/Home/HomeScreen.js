import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useOasisTheme } from "../../theme";
import UserAPI from "../../api/user/userAPI";
import { getAccessToken } from "../../user/keychain";
import navigationService from "../../navigators/navigationService";
import HomeView from "./HomeView";
import HomeMenuSheet from "./HomeMenuSheet";
import { CARD_ROUTES } from "../../navigators/mainRoutes";

// Loads the user record (name, season, intention) and refreshes it whenever
// home comes back into view or the app returns to the foreground, so the
// greeting's time of day and anything changed elsewhere stay current.
export default function HomeScreen({ navigation }) {
  const t = useOasisTheme();
  const [user, setUser] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const [menuOpen, setMenuOpen] = useState(false);
  const loading = useRef(false);

  const refresh = useCallback(async () => {
    setNow(new Date());
    if (loading.current) return;
    loading.current = true;
    try {
      const token = await getAccessToken();
      const { data } = await UserAPI.getUser(token);
      if (data) setUser(data);
    } catch (e) {
      // Keep what's on screen; the next focus or foreground tries again.
      console.log("[home] couldn't load the user", e);
    } finally {
      loading.current = false;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && navigation.isFocused()) refresh();
    });
    return () => sub.remove();
  }, [navigation, refresh]);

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
