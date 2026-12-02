/**
 * Night-stage palettes for redesigned games: a deep two-stop gradient and the
 * colour of the soft light falling from the top. One per game id.
 */
// `card` is the gradient for that game's start and "Leave the game?" cards, and
// `accent` the colour of their main button (ink text sits on it).
export const STAGES = {
  "tap-rush": {
    colors: ["#3B2472", "#1F1245"],
    light: "#FFB347",
    card: ["#55339A", "#2E1B66"],
    accent: "#FFB347",
  },
  memory: {
    colors: ["#213A8F", "#0F1A4A"],
    light: "#8FB8FF",
    card: ["#3155C4", "#1A2A75"],
    accent: "#9FC4FF",
  },
  fusion: {
    colors: ["#0F5A4E", "#062B26"],
    light: "#6DECB9",
    card: ["#1A7A68", "#0B4038"],
    accent: "#6DECB9",
  },
  "color-catch": {
    colors: ["#142A4A", "#08101F"],
    light: "#5FD4FF",
    card: ["#22487A", "#0F2340"],
    accent: "#5FD4FF",
  },
  "word-pop": {
    colors: ["#0B5A86", "#05213D"],
    light: "#7FE0FF",
    card: ["#167BAE", "#0A3C63"],
    accent: "#7FE0FF",
  },
  stack: {
    colors: ["#2A1E63", "#0D0A26"],
    light: "#B18CFF",
    card: ["#4A35A0", "#22185C"],
    accent: "#C9A8FF",
  },
  slider: {
    colors: ["#4A1F45", "#1C0B1E"],
    light: "#FFB38A",
    card: ["#6E2E66", "#391636"],
    accent: "#FFB38A",
  },
  maze: {
    colors: ["#0F4257", "#061A26"],
    light: "#9FF0D6",
    card: ["#1B6480", "#0C3247"],
    accent: "#9FF0D6",
  },
  slice: {
    colors: ["#4A1238", "#1C0617"],
    light: "#FF8FC0",
    card: ["#6E1D54", "#3A0C2C"],
    accent: "#FF9CC8",
  },
  "quick-math": {
    colors: ["#4A2410", "#1C0C04"],
    light: "#FFB347",
    card: ["#6E3418", "#3A1808"],
    accent: "#FFC266",
  },
  pipes: {
    colors: ["#2A2F4A", "#0F111E"],
    light: "#7FD0FF",
    card: ["#3A4570", "#1B2140"],
    accent: "#7FD0FF",
  },
  lights: {
    colors: ["#16183A", "#08091A"],
    light: "#FFD43B",
    card: ["#2C3070", "#141638"],
    accent: "#FFD84D",
  },
  paint: {
    colors: ["#2E2828", "#100D0D"],
    light: "#FF9F6B",
    card: ["#4A3B3C", "#231B1C"],
    accent: "#FF9F6B",
  },
  odd: {
    colors: ["#33331A", "#121208"],
    light: "#E8E36A",
    card: ["#4F4F27", "#26260F"],
    accent: "#E8E36A",
  },
  feed: {
    colors: ["#1F2A44", "#0B1020"],
    light: "#FFB37A",
    card: ["#36416C", "#171D38"],
    accent: "#FF9F6B",
  },
  parade: {
    colors: ["#4A1414", "#180606"],
    light: "#FFC266",
    card: ["#6E2020", "#360D0D"],
    accent: "#FFC266",
  },
  burrow: {
    colors: ["#2E2218", "#0F0A06"],
    light: "#FFB347",
    card: ["#4E3A26", "#261C10"],
    accent: "#FFB870",
  },
  shadow: {
    colors: ["#1E1838", "#0A0816"],
    light: "#FFD38A",
    card: ["#332A60", "#17122E"],
    accent: "#FFD38A",
  },
  spot: {
    colors: ["#183A24", "#08170E"],
    light: "#CFF3B4",
    card: ["#25563A", "#102A1C"],
    accent: "#A6E88A",
  },
  bridges: {
    colors: ["#11304C", "#06131F"],
    light: "#8FD0FF",
    card: ["#1E4C74", "#0C2438"],
    accent: "#FFD27A",
  },
  shapes: {
    colors: ["#2B2140", "#0F0B18"],
    light: "#7FE0C8",
    card: ["#40305E", "#1D162E"],
    accent: "#7FE0C8",
  },
  mirrors: {
    colors: ["#22255A", "#0C0D24"],
    light: "#FFD23F",
    card: ["#363B85", "#181A40"],
    accent: "#FFD23F",
  },
  daily: {
    colors: ["#1B2A5E", "#0A1028"],
    light: "#FFD84D",
    card: ["#2C3F86", "#141F4A"],
    accent: "#FFD84D",
  },
  // Bounce Buddy draws its own sky over this (see its Sky backdrop).
  bounce: {
    colors: ["#1E1A55", "#070926"],
    light: "#FFB3CF",
    card: ["#4C8FE8", "#2A55B8"],
    accent: "#FFB3CF",
  },
};
const FALLBACK = STAGES["tap-rush"];
export const stageFor = (theme) => STAGES[theme] ?? FALLBACK;
