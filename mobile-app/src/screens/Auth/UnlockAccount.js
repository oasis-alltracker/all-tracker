import React, { useEffect, useState } from "react";
import * as AppleAuthentication from "expo-apple-authentication";
import LoginAPI from "../../api/auth/loginAPI";
import UserAPI from "../../api/user/userAPI";
import { saveToken, getAccessToken } from "../../user/keychain";
import Toast from "react-native-toast-message";
import { Alert, Keyboard } from "react-native";
import PasswordForm from "../../components/auth/PasswordForm";
import navigationService from "../../navigators/navigationService";
import NotificationsHandler from "../../api/notifications/notificationsHandler";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { getUniqueId } from "react-native-device-info";

GoogleSignin.configure({
  androidClientId:
    "43771055341-cvak5frg7dsoeinv6l2t5fq0cll4blqi.apps.googleusercontent.com",
  iosClientId:
    "43771055341-6ifjbjlqepa7e78etvbo1qre9008fetv.apps.googleusercontent.com",
  webClientId:
    "43771055341-4cm2hvtpuo1sdjrbddoduopuqpvgm77i.apps.googleusercontent.com",
});

const UnlockAccount = (props) => {
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  //--------------------- APPLE LOGIN
  const [appleAuthAvailable, setAppleAuthAvailable] = useState(false);

  useEffect(() => {
    const checkAvailable = async () => {
      const isAvailable = await AppleAuthentication.isAvailableAsync();
      setAppleAuthAvailable(isAvailable);
    };
    checkAvailable();
  }, []);

  const appleSignin = async () => {
    setIsLoading(true);
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      const tokens = await LoginAPI.loginApple(credential.identityToken);
      await saveToken("accessToken", tokens.accessToken);
      await saveToken("refreshToken", tokens.refreshToken);
      await processUserAccessToken();
    } catch (e) {
      setIsLoading(false);
      console.log(e);
      Toast.show({
        type: "info",
        text1: "Apple sign-in unsuccessful",
        text2: "Please try again later.",
      });
    }
  };

  //--------------------- GOOGLE LOGIN

  const googleSignIn = async () => {
    try {
      setIsLoading(true);
      await GoogleSignin.hasPlayServices();
      const userInfo = await GoogleSignin.signIn();
      const tokens = await LoginAPI.loginGoogle(userInfo.idToken);
      await saveToken("accessToken", tokens.accessToken);
      await saveToken("refreshToken", tokens.refreshToken);
      await processUserAccessToken();
    } catch (e) {
      setIsLoading(false);
      console.log(e);
      Toast.show({
        type: "info",
        text1: "Google sign-in unsuccessful",
        text2: "Please try again later.",
      });
    }
  };

  //--------------------- SAVE USER TOKENS
  const processUserAccessToken = async () => {
    let systemNotificationsStatus;
    const accessToken = await getAccessToken();
    const { status: userStatus, data: userData } = await UserAPI.getUser(
      accessToken
    );

    setIsLoading(false);
    if (userData.isSetupComplete) {
      navigationService.reset("main", 0);
      var allNotifications = await NotificationsHandler.getNotifications(
        accessToken,
        "notifications"
      );
      if (allNotifications[0]?.preference === "on") {
        systemNotificationsStatus =
          await NotificationsHandler.checkNotificationsStatus(accessToken);
        NotificationsHandler.turnOnAllNotifications(accessToken);
      }
    } else {
      navigationService.navigate("contract");
    }
  };

  const onPressContinue = async () => {
    setIsLoading(true);
    Keyboard.dismiss();
    if (password.length > 0) {
      const deviceID = await getUniqueId();
      // undefined when the request fails (e.g. offline): falls through to
      // "Something went wrong" instead of leaving the spinner up.
      const { status, data } =
        (await LoginAPI.loginDevice(deviceID, password)) ?? {};

      if (status == 200 && data) {
        if (status == 200 && data?.accessToken && data?.refreshToken) {
          await saveToken("accessToken", data.accessToken);
          await saveToken("refreshToken", data.refreshToken);
          await processUserAccessToken();
        } else if (data.isAccountSuspended || data.isAccountLocked) {
          setIsLoading(false);
          Alert.alert(
            "Account Locked",
            "Your account has been locked for security reasons. To unlock it, you must contact us.",
            [{ text: "Ok" }],
            {
              cancelable: true,
            }
          );
        } else {
          setIsLoading(false);
          Toast.show({
            type: "info",
            text1: "Password is incorrect",
            text2: "Please try again.",
          });
        }
      } else {
        setIsLoading(false);
        Toast.show({
          type: "info",
          text1: "Something went wrong",
          text2: "Please try again later.",
        });
      }
    } else {
      setIsLoading(false);
      Toast.show({
        type: "info",
        text1: "Incomplete field",
        text2: "Please enter a password.",
      });
    }
  };

  return (
    <PasswordForm
      title="Enter your password"
      fields={[
        {
          placeholder: "Enter your password",
          value: password,
          onChangeText: setPassword,
        },
      ]}
      isLoading={isLoading}
      onContinue={() => onPressContinue()}
      appleAvailable={appleAuthAvailable}
      onApple={() => appleSignin()}
      onGoogle={() => googleSignIn()}
    />
  );
};

export default UnlockAccount;
