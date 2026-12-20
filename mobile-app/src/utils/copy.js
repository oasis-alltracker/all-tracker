// Copy for the helpers in this folder: greetings, and dates people see.
export const copy = {
  greeting: {
    morning: "Good morning",
    afternoon: "Good afternoon",
    evening: "Good evening",
    morningNamed: (name) => `Good morning, ${name}`,
    afternoonNamed: (name) => `Good afternoon, ${name}`,
    eveningNamed: (name) => `Good evening, ${name}`,
  },
  dates: {
    today: "Today",
    tomorrow: "Tomorrow",
    // 0 = Sunday, as weekdayOf() numbers them
    weekdays: [
      "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
    ],
    months: [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ],
    monthDay: (month, day) => `${month} ${day}`,
    monthDayYear: (month, day, year) => `${month} ${day}, ${year}`,
  },
};
