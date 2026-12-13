import UserAPI from "../api/user/userAPI";
import NotificationsHandler from "../api/notifications/notificationsHandler";
import navigationService from "../navigators/navigationService";
import { getAccessToken, saveToken } from "./keychain";

// After any sign-in: keeps the tokens, then goes home, or to the terms for a
// new account. Turns notifications back on for someone returning, as the
// password screen does.
export async function finishSignIn({ accessToken, refreshToken }) {
  await saveToken("accessToken", accessToken);
  await saveToken("refreshToken", refreshToken);

  const token = await getAccessToken();
  const { data: user } = await UserAPI.getUser(token);
  if (!user) throw new Error("Couldn't load the account");

  if (user.isSetupComplete) {
    navigationService.reset("main", 0);
    // Already signed in by now, so a failure here mustn't look like one.
    try {
      const notifications = await NotificationsHandler.getNotifications(
        token,
        "notifications",
      );
      if (notifications[0]?.preference === "on") {
        await NotificationsHandler.checkNotificationsStatus(token);
        NotificationsHandler.turnOnAllNotifications(token);
      }
    } catch (e) {
      console.log(e);
    }
  } else {
    navigationService.navigate("contract");
  }
}
