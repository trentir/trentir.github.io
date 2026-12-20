type BackgroundEvent = {
  key: `event.${string}`;
  stat: "health" | "happiness" | "knowledge" | "social";
  delta: number;
  icon: string;
};

// First matching band wins. Order within a band is part of deterministic selection.
export const backgroundEvents = [
  { throughAge: 5, events: [
    { key: "event.play", stat: "happiness", delta: 2, icon: "☀" },
    { key: "event.familyTime", stat: "social", delta: 2, icon: "♡" },
    { key: "event.discovery", stat: "knowledge", delta: 2, icon: "✧" },
  ] },
  { throughAge: 22, events: [
    { key: "event.study", stat: "knowledge", delta: 3, icon: "📖" },
    { key: "event.friendship", stat: "social", delta: 3, icon: "♡" },
    { key: "event.exercise", stat: "health", delta: 2, icon: "🌿" },
    { key: "event.creativity", stat: "happiness", delta: 3, icon: "✧" },
    { key: "event.challenge", stat: "happiness", delta: -3, icon: "◦" },
  ] },
  { throughAge: 64, events: [
    { key: "event.friendship", stat: "social", delta: 2, icon: "♡" },
    { key: "event.exercise", stat: "health", delta: 2, icon: "🌿" },
    { key: "event.familyTime", stat: "happiness", delta: 3, icon: "☀" },
    { key: "event.discovery", stat: "knowledge", delta: 2, icon: "✧" },
    { key: "event.challenge", stat: "happiness", delta: -3, icon: "◦" },
    { key: "event.quiet", stat: "happiness", delta: 1, icon: "◦" },
    { key: "event.travel", stat: "knowledge", delta: 2, icon: "↗" },
  ] },
  { throughAge: 110, events: [
    { key: "event.mentoring", stat: "social", delta: 3, icon: "✧" },
    { key: "event.garden", stat: "happiness", delta: 2, icon: "🌿" },
    { key: "event.legacy", stat: "happiness", delta: 1, icon: "◌" },
    { key: "event.familyTime", stat: "social", delta: 3, icon: "♡" },
    { key: "event.quiet", stat: "happiness", delta: 1, icon: "◦" },
  ] },
] satisfies {throughAge: number; events: BackgroundEvent[]}[];
