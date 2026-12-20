import React from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "../../components/ui/Text";
import { ScreenHeader } from "../../components/ui";
import { makeStyles } from "../../theme";
import { copy } from "./copy";

// Stand-in for the journal until Stream J rebuilds it (the old journal lived
// in the cut Mood & Sleep section). Temporary: never ships.
export default function JournalHolding({ navigation }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <ScreenHeader title={copy.journal.title} onBack={() => navigation.goBack()} />
      <View style={styles.body}>
        <Text style={styles.text}>{copy.journal.holding}</Text>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: {
    flex: 1,
    backgroundColor: t.colors.background,
    paddingHorizontal: t.layout.screenPaddingH,
  },
  body: { flex: 1, alignItems: "center", justifyContent: "center" },
  text: { ...t.text.bodyLight, color: t.colors.textMuted },
}));
