// Ticking tasks on the home card: a tick shows for a moment before the task
// leaves, and a second tap in that time undoes it (decided 2026-12-18). The
// tick is saved straight away, so closing the app can't lose it.
//
// Plain JavaScript with no React Native imports, so unit tests can load it.

export const TICK_LINGER_MS = 2000;

//   save(task, { saved, done })  saves one change; rejects if it failed
//   onChange(keys)   the tasks showing a tick changed
//   onLeave(key)     a ticked task's time is up and it's saved
//   onSettled()      nothing is waiting or being saved any more
//   onError()        a change couldn't be saved, and was put back
export function createTaskTicks({
  save,
  onChange,
  onLeave,
  onSettled,
  onError,
  lingerMs = TICK_LINGER_MS,
}) {
  // By key. `done` is what the user wants, `saved` what the backend has.
  const ticks = new Map();
  let changes = 0;
  let stopped = false;

  const notify = () => {
    if (stopped) return;
    onChange([...ticks].filter(([, tick]) => tick.done).map(([key]) => key));
  };

  const settle = (key) => {
    const tick = ticks.get(key);
    if (!tick || tick.saving || (tick.done && !tick.timeUp)) return;
    ticks.delete(key);
    if (stopped) return;
    if (tick.done) onLeave(key);
    notify();
    if (ticks.size === 0) onSettled();
  };

  // One change at a time, so an undo can't overtake the tick it undoes.
  const run = async (key, tick) => {
    if (tick.saving) return;
    tick.saving = true;
    while (tick.saved !== tick.done) {
      const { saved, done } = tick;
      try {
        await save(tick.task, { saved, done });
        tick.saved = done;
      } catch (e) {
        clearTimeout(tick.timer);
        tick.done = saved;
        tick.timeUp = true;
        notify();
        if (!stopped) onError(e);
      }
    }
    tick.saving = false;
    changes += 1;
    settle(key);
  };

  return {
    toggle(task) {
      const { key } = task;
      const tick = ticks.get(key) ?? { task, done: false, saved: false };
      ticks.set(key, tick);
      changes += 1;
      clearTimeout(tick.timer);
      tick.done = !tick.done;
      tick.timeUp = false;
      if (tick.done) {
        tick.timer = setTimeout(() => {
          tick.timeUp = true;
          settle(key);
        }, lingerMs);
      }
      notify();
      run(key, tick);
    },
    isIdle: () => ticks.size === 0,
    // Goes up with every tap and save. A task list requested before the latest
    // change may be out of date.
    changes: () => changes,
    stop() {
      stopped = true;
      ticks.forEach((tick) => clearTimeout(tick.timer));
    },
  };
}
