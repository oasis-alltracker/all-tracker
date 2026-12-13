import React, { useState, useEffect, useRef } from "react";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { NavigationContainer } from "@react-navigation/native";
import AppNavigator from "./src/navigators";
import navigationService from "./src/navigators/navigationService";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Provider } from "react-redux";
import { store, persistor } from "./src/store";
import { PersistGate } from "redux-persist/integration/react";
import { ActivityIndicator, StyleSheet, Platform, Alert } from "react-native";
import { getAccessToken, isLoggedIn, logout } from "./src/user/keychain";
import UserAPI from "./src/api/user/userAPI";
import * as Notifications from "expo-notifications";
import NetInfo from "@react-native-community/netinfo";
import Purchases from "react-native-purchases";
import Toast from "react-native-toast-message";
import { ThemeProvider } from "./src/contexts/ThemeProvider";
import axios from "axios";
import { fontAssets, palettes } from "./src/theme";
import { toastConfig } from "./src/components/ui/OasisToast";
import * as SplashScreen from "expo-splash-screen";

// Hide the splash screen ourselves once fonts are ready (see the effect in
// App). Expo's automatic hide waits for a native "content appeared" signal,
// which doesn't always fire after a dev Reload, leaving the app running
// invisibly under the splash.
SplashScreen.preventAutoHideAsync().catch(() => {});

// DEV ONLY: `EXPO_PUBLIC_DS_GALLERY=1 npx expo start -c` shows the design
// system gallery instead of the app. Always false in production builds.
const SHOW_DS_GALLERY = __DEV__ && process.env.EXPO_PUBLIC_DS_GALLERY === "1";

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Quicksand: require("./src/assets/fonts/Quicksand-Regular.ttf"),
    "Quicksand-SemiBold": require("./src/assets/fonts/Quicksand-SemiBold.ttf"),
    ...fontAssets, // Oasis relaunch fonts: Cormorant Garamond + DM Sans
  });
  const [loading, setLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [initialRoute, setInitialRoute] = useState("auth");
  const [initialMainRoute, setInitialMainRoute] = useState("mainscreen");

  const [notification, setNotification] = useState(false);
  const notificationListener = useRef();
  const responseListener = useRef();

  const showAlert = () => {
    Alert.alert(
      "Internet Connection",
      "You are offline. Some features may not be available.",
    );
  };

  useEffect(() => {
    axios.defaults.timeout = 8000;

    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        setNotification(notification);
      });

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((event) => {
        if (event.notification.request.content.title === "Habit Journal") {
          setInitialMainRoute("todos-habits");
        } else if (
          event.notification.request.content.title === "Task Reminder"
        ) {
          setInitialMainRoute("todos-habits");
        } else if (
          event.notification.request.content.title === "Wellness check-in"
        ) {
          setInitialMainRoute("mood-sleep");
        } else if (
          event.notification.request.content.title === "Sleep review"
        ) {
          setInitialMainRoute("mood-sleep");
        } else if (
          event.notification.request.content.title === "Bedtime reminder"
        ) {
          setInitialMainRoute("mood-sleep");
        }
      });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);

  useEffect(() => {
    const checkIsLoggedIn = async () => {
      if (await isLoggedIn()) {
        const accessToken = await getAccessToken();
        try {
          const { status: status, data: userData } =
            await UserAPI.getUser(accessToken);
          if (userData) {
            if (userData["isSetupComplete"]) {
              setInitialRoute("main");
            } else {
              setInitialRoute("auth");
            }
          } else {
            logout();
          }
        } catch (e) {
          logout();
        }
      }
      setLoading(false);
    };

    try {
      if (Platform.OS === "android") {
        Purchases.configure({ apiKey: "goog_qebjpCbePNjgIZTDmsuXLciQyyt" });
      } else if (Platform.OS === "ios") {
        Purchases.configure({ apiKey: "appl_UmNtbYioXdkYnRLudqwACDfioTQ" });
      }
    } catch (e) {
      console.log("Error configuring Purchases: ", e);
    }
    checkIsLoggedIn();
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected);
      if (!state.isConnected) {
        showAlert();
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (fontError) console.warn("[fonts] failed to load:", fontError);
  }, [fontError]);

  // Fonts loaded (or failed: carry on with system fonts) → reveal the app.
  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  // Wait for fonts, but never forever: if one fails to load, carry on with
  // the system font instead of leaving the user on the splash screen.
  if (!fontsLoaded && !fontError) {
    return null;
  }

  if (SHOW_DS_GALLERY) {
    // Required lazily so the gallery is never loaded unless the flag is on.
    const DesignGallery = require("./src/dev/DesignGallery").default;
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider>
          <SafeAreaProvider>
            <StatusBar style="dark" />
            <DesignGallery />
          </SafeAreaProvider>
        </ThemeProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <SafeAreaProvider>
          <Provider store={store}>
            <StatusBar translucent backgroundColor="transparent" />
            <PersistGate loading={null} persistor={persistor}>
              {loading || !isConnected ? (
                <ActivityIndicator
                  color={palettes.light.colors.textMuted}
                  size={"large"}
                  style={{ ...StyleSheet.absoluteFillObject, zIndex: 1 }}
                />
              ) : (
                <NavigationContainer ref={navigationService._navigator}>
                  <AppNavigator
                    initialRoute={initialRoute}
                    initialMainRoute={initialMainRoute}
                  />
                </NavigationContainer>
              )}
            </PersistGate>
          </Provider>
          <Toast
            config={toastConfig}
            position="top"
            topOffset={60}
            visibilityTime={2500}
          />
        </SafeAreaProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
