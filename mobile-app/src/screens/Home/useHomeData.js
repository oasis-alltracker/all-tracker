import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Toast from "react-native-toast-message";
import UserAPI from "../../api/user/userAPI";
import HabitStatusListAPI from "../../api/habits/habitStatusListAPI";
import ToDosAPI from "../../api/toDos/toDosAPI";
import TasksAPI from "../../api/tasks/tasksAPI";
import JournalEntriesAPI from "../../api/journal/journalEntriesAPI";
import ReflectiveMealsAPI from "../../api/diet/reflectiveMealsAPI";
import FoodEntriesMacrosAPI from "../../api/diet/foodEntriesMacrosAPI";
import WorkoutEntriesAPI from "../../api/fitness/workoutEntriesAPI";
import { getAccessToken } from "../../user/keychain";
import { universalCopy } from "../../theme";
import { appDay, msUntilNextAppDay } from "../../utils/dates";
import { copy } from "./copy";
import { createTaskTicks } from "./taskTicks";
import {
  buildHabits,
  buildTasks,
  taskUpdate,
  totalCalories,
  withCommas,
} from "./homeData";

// null = not loaded, which a card shows differently from "nothing there".
const emptyDay = (day) => ({
  day,
  habits: null,
  tasks: null,
  journal: false,
  nutrition: null,
  fitness: false,
});

const list = (value) => {
  if (!Array.isArray(value)) throw new Error("expected a list");
  return value;
};

async function loadUserAndNutrition(token, day) {
  const { data: user } = await UserAPI.getUser(token);
  if (!user) throw new Error("no user record");
  const nutrition = async () => {
    if (user.nutritionPath === "reflective") {
      const meals = list(
        await ReflectiveMealsAPI.getReflectiveMealsForToday(token, day),
      );
      return meals.length ? universalCopy.nutritionReflectiveFulfilled : null;
    }
    // "tracking", or not chosen yet: the tracker is all there is to log with.
    const kcal = totalCalories(
      await FoodEntriesMacrosAPI.getFoodMacrosForDay(token, day),
    );
    return kcal > 0
      ? universalCopy.nutritionTrackingFulfilled(withCommas(kcal))
      : null;
  };
  const [result] = await Promise.allSettled([nutrition()]);
  return { user, nutrition: result };
}

// Everything on the home screen: the user record and today's habits, tasks,
// journal, food and movement. Refreshes when home comes into view, when the
// app returns to the foreground, and when the day rolls over at 4 am. A
// request that fails leaves its card as it was.
export default function useHomeData(navigation) {
  const [user, setUser] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const [data, setData] = useState(() => emptyDay(appDay()));
  const [ticked, setTicked] = useState([]); // keys of tasks showing a tick

  const mounted = useRef(true);
  const lastRefresh = useRef(0);
  const ticks = useRef(null);

  const refresh = useCallback(async () => {
    const id = ++lastRefresh.current;
    const changesAtStart = ticks.current?.changes() ?? 0;
    const day = appDay();
    setNow(new Date());
    // Yesterday's ticks and green cards go as soon as it's a new day.
    setData((prev) => (prev.day === day ? prev : emptyDay(day)));

    try {
      const token = await getAccessToken();
      if (!token) return;
      const [account, habits, tasks, journal, fitness] = await Promise.allSettled([
        loadUserAndNutrition(token, day),
        HabitStatusListAPI.getHabitStatusList(token, day).then((r) => buildHabits(list(r))),
        Promise.all([
          ToDosAPI.getToDos(token, false),
          TasksAPI.getDueAndOverdueTaks(token, day),
        ]).then(([toDos, recurring]) => buildTasks(list(toDos), list(recurring), day)),
        JournalEntriesAPI.getJournalEntriesForToday(token, day).then((r) => list(r).length > 0),
        WorkoutEntriesAPI.getWorkoutEntriesForToday(token, day).then((r) => list(r).length > 0),
      ]);
      // A newer refresh has started, so its answers win.
      if (!mounted.current || id !== lastRefresh.current) return;

      const or = (result, previous) =>
        result.status === "fulfilled" ? result.value : previous;
      // A task ticked since this started may still be in the list it got. The
      // refresh after the tick settles brings the right one.
      const tasksAreCurrent =
        !ticks.current ||
        (ticks.current.isIdle() && ticks.current.changes() === changesAtStart);

      setData((prev) => ({
        day,
        habits: or(habits, prev.habits),
        tasks: tasksAreCurrent ? or(tasks, prev.tasks) : prev.tasks,
        journal: or(journal, prev.journal),
        fitness: or(fitness, prev.fitness),
        nutrition:
          account.status === "fulfilled"
            ? or(account.value.nutrition, prev.nutrition)
            : prev.nutrition,
      }));
      if (account.status === "fulfilled") setUser(account.value.user);
    } catch (e) {
      console.log("[home] couldn't refresh", e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && navigation.isFocused()) refresh();
    });
    return () => sub.remove();
  }, [navigation, refresh]);

  // Set again after every refresh, because `now` changes.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (navigation.isFocused()) refresh();
    }, msUntilNextAppDay(now) + 1000);
    return () => clearTimeout(timer);
  }, [navigation, now, refresh]);

  useEffect(() => {
    mounted.current = true;
    const controller = createTaskTicks({
      save: async (task, change) => {
        const token = await getAccessToken();
        const today = appDay();
        const { id, body } = taskUpdate(task, { ...change, today });
        if (task.recurring) await TasksAPI.updateTask(token, id, body);
        else await ToDosAPI.updateToDo(token, id, body, today);
      },
      onChange: setTicked,
      onLeave: (key) =>
        setData((prev) => ({
          ...prev,
          tasks: prev.tasks?.filter((task) => task.key !== key) ?? null,
        })),
      onSettled: refresh,
      onError: (e) => {
        console.log("[home] couldn't save the task", e);
        Toast.show({
          type: "error",
          text1: copy.taskSaveFailed.title,
          text2: copy.taskSaveFailed.body,
        });
      },
    });
    ticks.current = controller;
    return () => {
      mounted.current = false;
      controller.stop();
      ticks.current = null;
    };
  }, [refresh]);

  const toggleTask = useCallback((task) => ticks.current?.toggle(task), []);

  return { user, now, data, ticked, toggleTask };
}
