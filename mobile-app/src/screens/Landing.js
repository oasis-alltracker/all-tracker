import React from "react";
import { Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import navigationService from "../navigators/navigationService";
import { isAccountCreated } from "../user/keychain";
import { makeStyles } from "../theme";
import { OasisMark, Orbs, PrimaryButton } from "../components/ui";

// The first screen, signed out. Just the mark, the wordmark and the way in:
// onboarding's Welcome comes a few screens later and says the rest.
const Landing = () => {
  const styles = useStyles();

  const onPressGetStarted = async () => {
    const accountCreated = await isAccountCreated();
    if (accountCreated) {
      navigationService.navigate("unlockAccount");
    } else {
      navigationService.navigate("createAccountLock");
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
        <PrimaryButton title="Get Started" onPress={() => onPressGetStarted()} />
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
