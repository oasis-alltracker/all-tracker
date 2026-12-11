import React from "react";
import Spinner from "react-native-loading-spinner-overlay";
import { useOasisTheme } from "../../theme";

// The full-screen spinner while signing in, in Oasis colours.
export default function LoadingOverlay({ visible }) {
  const t = useOasisTheme();
  return (
    <Spinner
      visible={visible}
      color={t.colors.text}
      overlayColor={t.colors.veil}
    />
  );
}
