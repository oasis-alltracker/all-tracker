import React from "react";
import { Image, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import navigationService from "../../navigators/navigationService";
import { makeStyles } from "../../theme";
import { PressableScale, PrimaryButton, TextField } from "../ui";
import StepLayout, {
  StepHeader,
} from "../../screens/Onboarding/components/StepLayout";
import LoadingOverlay from "./LoadingOverlay";

// How the two password screens look (create, unlock). They keep all the
// sign-in logic; this only draws it.
//
//   fields  [{ placeholder, value, onChangeText }]
export default function PasswordForm({
  title,
  fields,
  isLoading,
  onContinue,
  appleAvailable,
  onApple,
  onGoogle,
}) {
  const styles = useStyles();

  return (
    <StepLayout
      onBack={() => navigationService.goBack()}
      glide
      footer={<PrimaryButton title="Continue" onPress={onContinue} />}
      footerExtra={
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
      }
    >
      <StatusBar style="dark" />
      <LoadingOverlay visible={isLoading} />
      <StepHeader question={title} />
      <View style={styles.fields}>
        {fields.map(({ placeholder, value, onChangeText }) => (
          <TextField
            key={placeholder}
            placeholder={placeholder}
            accessibilityLabel={placeholder}
            secureTextEntry={true}
            onChangeText={onChangeText}
            autoCapitalize="none"
            value={value}
          />
        ))}
      </View>
    </StepLayout>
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
  fields: { gap: t.sp.md },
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
