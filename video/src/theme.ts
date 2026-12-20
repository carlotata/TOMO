export const colors = {
  cream: "#fff9f2",
  creamSoft: "#ffe7da",
  paper: "#ffffff",
  panel: "#f2f4ef",
  ink: "#16211b",
  inkDeep: "#101812",
  inkSoft: "#3b463e",
  inkMute: "#4d5951",
  line: "#d7ddd6",
  lineStrong: "#c5cdc4",
  tomato: "#c3300f",
  tomatoDeep: "#9d260c",
  basil: "#1d6b46",
  basilDeep: "#175a3a",
  basilTint: "#eaf3ec",
  peach: "#ffe7da",
} as const;

export const fonts = {
  display: '"Big Shoulders Display", "Arial Narrow", "Helvetica Neue", sans-serif',
  body: '"Schibsted Grotesk", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
} as const;

export const video = {
  width: 1080,
  height: 1920,
  fps: 30,
  durationInFrames: 900,
} as const;

// Scene lengths in frames. They add up to the full 900 frames.
export const scenes = {
  hook: 120,
  kitchen: 180,
  randomizer: 240,
  features: 180,
  outro: 180,
} as const;
