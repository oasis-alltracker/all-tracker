import React, { useState } from "react";
import { View } from "react-native";
import { Text } from "../components/ui/Text";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import navigationService from "../navigators/navigationService";
import Toast from "react-native-toast-message";
import { getUniqueId } from "react-native-device-info";
import LoginAPI from "../api/auth/loginAPI";
import { makeStyles } from "../theme";
import { OasisMark, Orbs, PrimaryButton } from "../components/ui";

// The first screen, signed out. Just the mark, the wordmark and the way in:
// onboarding's Welcome comes a few screens later and says the rest.
const Landing = () => {
  const styles = useStyles();

  const [checking, setChecking] = useState(false);

  // A phone with a device password goes to its password, as before. Everyone
  // else signs in by email, Apple or Google. If the check fails, nothing moves:
  // the email screen could make a second, empty account.
  const onPressGetStarted = async () => {
    setChecking(true);
    const { data } = await LoginAPI.deviceExists(await getUniqueId());
    setChecking(false);
    if (data?.exists === true) {
      navigationService.navigate("unlockAccount");
    } else if (data?.exists === false) {
      navigationService.navigate("enterEmail");
    } else {
      Toast.show({
        type: "info",
        text1: "Something went wrong",
        text2: "Please check your connection and try again.",
      });
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Orbs arrangement="landing" />
      <SafeAreaView edges={["top", "bottom"]} style={styles.content}>
        <View style={styles.brand}>
          <OasisMark size={104} />
          <Text style={styles.wordmark} accessibilityRole="header">
            oasis
          </Text>
        </View>
        <PrimaryButton
          title="Get Started"
          onPress={() => onPressGetStarted()}
          loading={checking}
        />
      </SafeAreaView>
    </View>
  );
};

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.background },
  content: { flex: 1, paddingHorizontal: 28, paddingBottom: t.sp.lg },
  brand: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: t.sp.xxxl,
  },
  wordmark: { ...t.text.welcomeWordmark, color: t.colors.text },
}));

export default Landing;
