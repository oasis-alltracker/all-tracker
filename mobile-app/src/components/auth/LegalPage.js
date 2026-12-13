import React from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text } from "../ui/Text";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import navigationService from "../../navigators/navigationService";
import { makeStyles } from "../../theme";

// Frame for the long legal pages: back arrow, serif title, scrolling text.
// LegalHeading and LegalText draw what's inside.
export default function LegalPage({ title, children }) {
  const styles = useStyles();
  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.backRow}>
        <Pressable
          onPress={() => navigationService.goBack()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Text style={styles.back}>←</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function LegalHeading({ children }) {
  const styles = useStyles();
  return (
    <Text style={styles.heading} accessibilityRole="header">
      {children}
    </Text>
  );
}

export function LegalText({ children }) {
  const styles = useStyles();
  return <Text style={styles.text}>{children}</Text>;
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.background },
  backRow: {
    height: 52,
    paddingHorizontal: 28,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  back: { ...t.text.navBack, color: t.colors.textMuted },
  pressed: { opacity: 0.5 },
  content: { paddingHorizontal: 28, paddingBottom: 64 },
  title: {
    ...t.text.onboardingQuestion,
    color: t.colors.text,
    marginTop: t.sp.sm,
  },
  heading: {
    ...t.text.body,
    fontFamily: t.fonts.sansMedium,
    color: t.colors.text,
    marginTop: t.sp.xxxl,
  },
  // The text colour, not muted: this is long and needs to be readable.
  text: { ...t.text.onboardingGuidance, color: t.colors.text, marginTop: t.sp.md },
}));
