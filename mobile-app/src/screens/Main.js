import React, { useEffect } from "react";
import { createStackNavigator } from "@react-navigation/stack";
import TodosHabits from "./Todos-Habits";
import FitnessDiet from "./Fitness-Diet";
import MealPage from "./Fitness-Diet/mealPages/MealPage";
import SearchFood from "./Fitness-Diet/mealPages/SearchFood";
import BarcodeScanner from "./Fitness-Diet/mealPages/BarcodeScanner";
import SetupNavigator from "./Setup/navigator";
import HomeScreen from "./Home/HomeScreen";
import JournalHolding from "./Home/JournalHolding";
import { MAIN_ROUTES } from "../navigators/mainRoutes";

// The signed-in app. Home is the daily view and every section opens on top of
// it, so back always leads home (dev plan H-06: the hamburger drawer is gone).
// The legacy sections stay until each one is rebuilt. The meal pages and
// "setup" stay registered because the legacy nutrition screens and the macro
// goals modal navigate to them by name.
const Stack = createStackNavigator();

const MainStack = ({ navigation, initialMainRoute = "home" }) => {
  // A notification tap (App.js) can ask for a section. It opens on top of
  // Home, so back still leads home.
  useEffect(() => {
    if (MAIN_ROUTES.includes(initialMainRoute)) {
      navigation.navigate("main", { screen: initialMainRoute });
    }
  }, [initialMainRoute]);

  return (
    <Stack.Navigator
      initialRouteName="home"
      screenOptions={{ headerShown: false, gestureEnabled: true }}
    >
      <Stack.Screen name="home" component={HomeScreen} />
      <Stack.Screen name="todos-habits" component={TodosHabits} />
      <Stack.Screen name="fitness-diet" component={FitnessDiet} />
      <Stack.Screen name="journal" component={JournalHolding} />
      <Stack.Screen name="mealPage" component={MealPage} />
      <Stack.Screen name="searchFood" component={SearchFood} />
      <Stack.Screen name="barcodeScanner" component={BarcodeScanner} />
      <Stack.Screen name="setup" component={SetupNavigator} />
    </Stack.Navigator>
  );
};

export default MainStack;
