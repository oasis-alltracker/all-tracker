import React from "react";
import { createStackNavigator } from "@react-navigation/stack";
import Landing from "../Landing";
import UnlockAccount from "./UnlockAccount";
import EnterEmail from "./EnterEmail";
import EnterCode from "./EnterCode";

const Stack = createStackNavigator();

const options = {
  headerShown: false,
  gestureEnabled: true,
};

function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={options} initialRouteName={"landing"}>
      <Stack.Screen name="landing" component={Landing} />
      <Stack.Screen name="unlockAccount" component={UnlockAccount} />
      <Stack.Screen name="enterEmail" component={EnterEmail} />
      <Stack.Screen name="enterCode" component={EnterCode} />
    </Stack.Navigator>
  );
}

export default AuthNavigator;
