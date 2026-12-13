import React from "react";
import { Image, View } from "react-native";
import { Text } from "../ui/Text";
import { StatusBar } from "expo-status-bar";
import navigationService from "../../navigators/navigationService";
import { makeStyles } from "../../theme";
import { PressableScale, PrimaryButton } from "../ui";
import StepLayout, {
  StepHeader,
} from "../../screens/Onboarding/components/StepLayout";
import LoadingOverlay from "./LoadingOverlay";

// The frame every sign-in screen shares: back arrow, serif heading, an optional
// line under it, the screen's fields, and Continue gliding up with the keyboard.
//
//   partners  optional { appleAvailable, onApple, onGoogle }: "or" with the
//             Apple and Google buttons under Continue
//   below     optional, anything else under Continue ("Send a new code")
// Both sit behind the keyboard while it's up.
export default function AuthLayout({
  title,
  subtitle,
  isLoading,
  onContinue,
  partners,
  below,
  children,
}) {
  const styles = useStyles();

  return (
    <StepLayout
      onBack={() => navigationService.goBack()}
      glide
      footer={<PrimaryButton title="Continue" onPress={onContinue} />}
      footerExtra={
        partners || below ? (
          <View>
            {below}
            {partners ? <Partners {...partners} /> : null}
          </View>
        ) : null
      }
    >
      <StatusBar style="dark" />
      <LoadingOverlay visible={isLoading} />
      <StepHeader question={title} tight={Boolean(subtitle)} />
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children}
    </StepLayout>
  );
}

function Partners({ appleAvailable, onApple, onGoogle }) {
  const styles = useStyles();
  return (
    <View style={styles.partners}>
      <View style={styles.orRow}>
        <View style={styles.line} />
        <Text style={styles.or}>or</Text>
        <View style={styles.line} />
      </View>
      <View style={styles.buttons}>
        {appleAvailable ? (
          <PartnerButton
            label="Apple"
            source={require("../../assets/images/apple-black.png")}
            onPress={onApple}
          />
        ) : null}
        <PartnerButton
          label="Google"
          source={require("../../assets/images/google.png")}
          onPress={onGoogle}
        />
      </View>
    </View>
  );
}

function PartnerButton({ label, source, onPress }) {
  const styles = useStyles();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      style={styles.button}
    >
      <Image source={source} style={styles.icon} />
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  subtitle: {
    ...t.text.onboardingGuidance,
    color: t.colors.textMuted,
    marginBottom: t.sp.xxl,
  },
  partners: { paddingTop: t.sp.xl, paddingBottom: t.sp.sm, gap: t.sp.lg },
  orRow: { flexDirection: "row", alignItems: "center", gap: t.sp.md },
  line: { flex: 1, height: 1, backgroundColor: t.colors.border },
  or: { ...t.text.bodyLight, color: t.colors.textMuted },
  buttons: { flexDirection: "row", justifyContent: "center", gap: t.sp.xl },
  button: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...t.shadow.sm,
  },
  icon: { width: 24, height: 24, tintColor: t.colors.text },
}));
