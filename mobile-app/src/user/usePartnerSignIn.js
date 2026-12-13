import { useEffect, useState } from "react";
import * as AppleAuthentication from "expo-apple-authentication";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import Toast from "react-native-toast-message";
import LoginAPI from "../api/auth/loginAPI";
import { finishSignIn } from "./finishSignIn";

GoogleSignin.configure({
  androidClientId:
    "43771055341-cvak5frg7dsoeinv6l2t5fq0cll4blqi.apps.googleusercontent.com",
  iosClientId:
    "43771055341-6ifjbjlqepa7e78etvbo1qre9008fetv.apps.googleusercontent.com",
  webClientId:
    "43771055341-4cm2hvtpuo1sdjrbddoduopuqpvgm77i.apps.googleusercontent.com",
});

// Sign in with Apple or Google, as the password screens do it.
// Returns the `partners` prop for AuthLayout.
export function usePartnerSignIn(setIsLoading) {
  const [appleAvailable, setAppleAvailable] = useState(false);
  useEffect(() => {
    AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  const signIn = (partner, getTokens) => async () => {
    setIsLoading(true);
    try {
      await finishSignIn(await getTokens());
      setIsLoading(false);
    } catch (e) {
      setIsLoading(false);
      console.log(e);
      Toast.show({
        type: "info",
        text1: `${partner} sign-in unsuccessful`,
        text2: "Please try again later.",
      });
    }
  };

  return {
    appleAvailable,
    onApple: signIn("Apple", async () => {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      return LoginAPI.loginApple(credential.identityToken);
    }),
    onGoogle: signIn("Google", async () => {
      await GoogleSignin.hasPlayServices();
      const userInfo = await GoogleSignin.signIn();
      return LoginAPI.loginGoogle(userInfo.idToken);
    }),
  };
}
