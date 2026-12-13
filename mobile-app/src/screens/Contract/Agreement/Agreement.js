import React, { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { Text } from "../../../components/ui/Text";
import { StatusBar } from "expo-status-bar";
import navigationService from "../../../navigators/navigationService";
import Toast from "react-native-toast-message";
import NotificationsHandler from "../../../api/notifications/notificationsHandler";
import { getAccessToken } from "../../../user/keychain";
import { makeStyles } from "../../../theme";
import { PressableScale, PrimaryButton } from "../../../components/ui";
import LoadingOverlay from "../../../components/auth/LoadingOverlay";
import StepLayout from "../../Onboarding/components/StepLayout";

// The repo is public on purpose, so people can check there's nothing hidden.
const CODE_URL = "https://github.com/oasis-alltracker/all-tracker";

const Agreement = () => {
  const styles = useStyles();
  const [checked, setChecked] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const onPressContinue = async () => {
    if (checked) {
      setIsLoading(true);
      const token = await getAccessToken();
      try {
        await NotificationsHandler.updateNotification(
          token,
          "notifications",
          "undefined",
          "undefined",
          "undefined",
          "undefined",
          "on"
        );
        await NotificationsHandler.updateNotification(
          token,
          "taskPreference",
          "undefined",
          "undefined",
          "undefined",
          "undefined",
          "on"
        );
        await NotificationsHandler.updateNotification(
          token,
          "habitPreference",
          "undefined",
          "undefined",
          "undefined",
          "undefined",
          "on"
        );
        await NotificationsHandler.updateNotification(
          token,
          "moodPreference",
          "undefined",
          "undefined",
          "undefined",
          "undefined",
          "off"
        );
        await NotificationsHandler.updateNotification(
          token,
          "sleepPreference",
          "undefined",
          "undefined",
          "undefined",
          "undefined",
          "off"
        );
        await NotificationsHandler.updateNotification(
          token,
          "morningPreference",
          "undefined",
          "undefined",
          "undefined",
          "undefined",
          "off"
        );

        setChecked(false);
        setIsLoading(false);
        navigationService.navigate("onboarding");
      } catch (e) {
        console.log(e);
        setIsLoading(false);
        Toast.show({
          type: "info",
          text1: "Something went wrong",
          text2: "Please try again later.",
        });
      }
    } else {
      Toast.show({
        type: "info",
        text1: "Unchecked agreements",
        text2: "Please confirm you read and understand the agreements.",
      });
    }
  };

  return (
    <StepLayout
      footer={
        <PrimaryButton title="Continue" onPress={() => onPressContinue()} />
      }
    >
      <StatusBar style="dark" />
      <LoadingOverlay visible={isLoading} />
      <View style={styles.main}>
        <View style={styles.headline}>
          <Text style={styles.title} accessibilityRole="header">
            Welcome to Oasis!
          </Text>
          <Text style={styles.quote}>Your words belong to you.</Text>
        </View>

        <Text style={styles.trust}>
          Our code is public, and you can delete{"\n"}everything anytime.
        </Text>
        <Pressable
          onPress={() => Linking.openURL(CODE_URL).catch(() => {})}
          accessibilityRole="link"
          style={({ pressed }) => [styles.code, pressed && styles.pressed]}
        >
          <Text style={styles.codeText}>See our code</Text>
        </Pressable>

        <View style={styles.links}>
          <DocumentLink
            before="Read our "
            name="Terms of Service"
            onPress={() => navigationService.navigate("termsOfService")}
          />
          <DocumentLink
            before="Read the "
            name="Privacy Policy"
            onPress={() => navigationService.navigate("privacyPolicy")}
          />
          <DocumentLink
            before="Read the "
            name="User Agreement"
            onPress={() => navigationService.navigate("userAgreement")}
          />
        </View>
      </View>

      <View style={styles.agree}>
        <Pressable
          onPress={() => setChecked((pr) => !pr)}
          hitSlop={12}
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          style={[styles.box, checked && styles.boxChecked]}
        >
          {checked ? <Text style={styles.tick}>✓</Text> : null}
        </Pressable>
        <Text style={styles.agreeText}>
          I understand and agree to the{" "}
          <Text style={styles.strong}>Terms of Service</Text>, including the{" "}
          <Text style={styles.strong}>Privacy Policy</Text> and{" "}
          <Text style={styles.strong}>User Agreement</Text>
        </Text>
      </View>
    </StepLayout>
  );
};

function DocumentLink({ before, name, onPress }) {
  const styles = useStyles();
  return (
    <PressableScale onPress={onPress} style={styles.link}>
      <Text style={styles.linkText}>
        {before}
        <Text style={styles.linkName}>{name}</Text>
      </Text>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  // Everything above the agreement, centred in the space that's left.
  main: { flex: 1, justifyContent: "center", alignItems: "center" },
  // The title and the quote read as one headline.
  headline: { alignItems: "center", gap: t.sp.xs, marginBottom: t.sp.xl },
  title: {
    ...t.text.completionTitle,
    color: t.colors.text,
    textAlign: "center",
  },
  quote: {
    ...t.text.firstEntryPrompt,
    color: t.colors.text,
    textAlign: "center",
  },
  trust: {
    ...t.text.onboardingGuidance,
    color: t.colors.textMuted,
    textAlign: "center",
  },
  code: { minHeight: 44, justifyContent: "center" },
  codeText: {
    ...t.text.bodyLight,
    fontFamily: t.fonts.sansMedium,
    color: t.colors.text,
    textDecorationLine: "underline",
  },
  pressed: { opacity: 0.5 },
  links: { alignItems: "center", marginTop: t.sp.xxxl },
  link: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  linkText: { ...t.text.onboardingTask, color: t.colors.textMuted },
  linkName: {
    fontFamily: t.fonts.sansMedium,
    color: t.colors.text,
    textDecorationLine: "underline",
  },
  // Next to Continue, since that's what it's for.
  agree: {
    flexDirection: "row",
    gap: t.sp.md,
    marginTop: t.sp.lg,
    marginBottom: t.sp.sm,
  },
  // The box on onboarding's tasks, with a ticked state.
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  boxChecked: {
    backgroundColor: t.colors.primary,
    borderColor: t.colors.primary,
  },
  tick: { ...t.text.habitToggleCheck, color: t.colors.onPrimary },
  agreeText: { ...t.text.onboardingGuidance, color: t.colors.text, flex: 1 },
  strong: { fontFamily: t.fonts.sansMedium },
}));

export default Agreement;
