import React from "react";
import { View } from "react-native";
import { makeStyles } from "../../theme";
import { TextField } from "../ui";
import AuthLayout from "./AuthLayout";

// How the "Enter your password" screen looks, for people who signed up with a
// device password. The screen keeps all the sign-in logic; this only draws it.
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
    <AuthLayout
      title={title}
      isLoading={isLoading}
      onContinue={onContinue}
      partners={{ appleAvailable, onApple, onGoogle }}
    >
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
    </AuthLayout>
  );
}

const useStyles = makeStyles((t) => ({
  fields: { gap: t.sp.md },
}));
