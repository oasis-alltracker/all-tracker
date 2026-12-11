// "Good morning, Aidan", or just "Good morning" without a name. Follows the
// clock, not the app day: at 1 am it's morning (thesis_alignment.md, "App day").
export function greetingFor(name, now = new Date()) {
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const trimmed = name?.trim();
  return trimmed ? `${greeting}, ${trimmed}` : greeting;
}
