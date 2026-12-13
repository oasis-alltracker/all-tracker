import React, { useEffect, useRef, useState } from "react";
import { Keyboard } from "react-native";
import Toast from "react-native-toast-message";
import LoginAPI from "../../api/auth/loginAPI";
import { makeStyles } from "../../theme";
import { SecondaryTextButton, TextField } from "../../components/ui";
import AuthLayout from "../../components/auth/AuthLayout";
import { finishSignIn } from "../../user/finishSignIn";
import {
  CODE_LENGTH,
  RESEND_SECONDS,
  messages,
  tidyCode,
} from "../../user/emailSignIn";

// The 6-digit code from the email. It goes as soon as all six are in, and iOS
// can fill it straight from Mail.
export default function EnterCode({ route }) {
  const { email } = route.params;
  const styles = useStyles();
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [resendIn, setResendIn] = useState(RESEND_SECONDS);
  const checking = useRef(false);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const check = async (value) => {
    if (checking.current) return;
    if (value.length !== CODE_LENGTH) {
      Toast.show({ type: "info", ...messages.incorrectCode });
      return;
    }
    checking.current = true;
    Keyboard.dismiss();
    setIsLoading(true);
    try {
      const { data } = await LoginAPI.loginCode(email, value);
      if (data?.accessToken && data?.refreshToken) {
        await finishSignIn(data);
      } else {
        setCode("");
        Toast.show({
          type: "info",
          ...(messages[data?.loginFailed] ?? messages.failed),
        });
      }
    } catch (e) {
      console.log(e);
      Toast.show({ type: "info", ...messages.failed });
    }
    setIsLoading(false);
    checking.current = false;
  };

  const onChange = (text) => {
    const tidy = tidyCode(text);
    setCode(tidy);
    if (tidy.length === CODE_LENGTH) check(tidy);
  };

  const resend = async () => {
    setResendIn(RESEND_SECONDS);
    const { data } = await LoginAPI.requestCode(email);
    Toast.show({
      type: "info",
      ...(data?.sent
        ? messages.resent
        : data?.reason === "limit"
          ? messages.limit
          : data?.reason === "wait"
            ? messages.resent
            : messages.failed),
    });
  };

  return (
    <AuthLayout
      title="Check your email"
      subtitle={`We sent a 6-digit code to ${email}.`}
      isLoading={isLoading}
      onContinue={() => check(code)}
      below={
        <SecondaryTextButton
          title="Send a new code"
          onPress={resend}
          disabled={resendIn > 0 || isLoading}
          style={styles.resend}
        />
      }
    >
      <TextField
        value={code}
        onChangeText={onChange}
        placeholder="000000"
        accessibilityLabel="6-digit code"
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus
        style={styles.code}
      />
    </AuthLayout>
  );
}

const useStyles = makeStyles((t) => ({
  code: {
    ...t.text.chipEmoji,
    fontSize: 28,
    letterSpacing: 10,
    textAlign: "center",
    paddingVertical: t.sp.lg,
  },
  resend: { marginTop: t.sp.sm },
}));
