import React from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Text";
import Toast from "react-native-toast-message";
import { makeStyles } from "../../theme";

// Pop-up notices, in Oasis colours and type: a white card with a soft border,
// a short medium line and an optional quieter one under it. Tapping it hides
// it. Used for every type (info, success, error), so they all look alike.
function OasisToast({ text1, text2 }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={() => Toast.hide()}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={styles.card}
    >
      <View style={styles.text}>
        {text1 ? (
          <Text style={styles.title} numberOfLines={2}>
            {text1}
          </Text>
        ) : null}
        {text2 ? (
          <Text style={styles.body} numberOfLines={3}>
            {text2}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const render = (props) => <OasisToast {...props} />;

// Pass as <Toast config={toastConfig} />.
export const toastConfig = { info: render, success: render, error: render };

const useStyles = makeStyles((t) => ({
  card: {
    width: "88%",
    maxWidth: 420,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.colors.border,
    paddingVertical: 14,
    paddingHorizontal: t.sp.xl,
    ...t.shadow.sm,
  },
  text: { gap: 2 },
  title: {
    ...t.text.body,
    fontFamily: t.fonts.sansMedium,
    color: t.colors.text,
  },
  body: { ...t.text.toastBody, color: t.colors.textMuted },
}));
