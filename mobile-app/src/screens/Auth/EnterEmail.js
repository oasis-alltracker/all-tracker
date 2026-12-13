import React, { useState } from "react";
import { Keyboard } from "react-native";
import Toast from "react-native-toast-message";
import LoginAPI from "../../api/auth/loginAPI";
import navigationService from "../../navigators/navigationService";
import { TextField } from "../../components/ui";
import AuthLayout from "../../components/auth/AuthLayout";
import { usePartnerSignIn } from "../../user/usePartnerSignIn";
import { isEmail, messages, tidyEmail } from "../../user/emailSignIn";

// Sign in or up with an emailed code, or with Apple or Google. No password.
export default function EnterEmail() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const partners = usePartnerSignIn(setIsLoading);

  const onContinue = async () => {
    if (!isEmail(email)) {
      Toast.show({ type: "info", ...messages.invalidEmail });
      return;
    }
    Keyboard.dismiss();
    setIsLoading(true);
    const { data } = await LoginAPI.requestCode(tidyEmail(email));
    setIsLoading(false);

    // "wait": one was sent moments ago, so it's on its way.
    if (data?.sent || data?.reason === "wait") {
      navigationService.navigate("enterCode", { email: tidyEmail(email) });
    } else {
      Toast.show({
        type: "info",
        ...(data?.reason === "limit" ? messages.limit : messages.failed),
      });
    }
  };

  return (
    <AuthLayout
      title="What's your email?"
      subtitle="We'll send you a code to sign in. No password needed."
      isLoading={isLoading}
      onContinue={onContinue}
      partners={partners}
    >
      <TextField
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        accessibilityLabel="Email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="go"
        onSubmitEditing={onContinue}
      />
    </AuthLayout>
  );
}
