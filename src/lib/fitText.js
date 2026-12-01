/**
 * Sizing for big headlines (Baloo 2 ExtraBold, see `display` in theme.js).
 * `adjustsFontSizeToFit` doesn't work on web and can shrink text to nothing on
 * Android, so headlines that include the player's name are sized from an
 * estimate of their width. Ratios are the font's advance widths per 1px of font
 * size, read from Baloo2_800ExtraBold.ttf.
 */
const ADVANCE = {
  " ": 0.2,
  A: 0.627,
  B: 0.619,
  C: 0.571,
  D: 0.666,
  E: 0.548,
  F: 0.531,
  G: 0.664,
  H: 0.672,
  I: 0.305,
  J: 0.412,
  K: 0.615,
  L: 0.513,
  M: 0.797,
  N: 0.679,
  O: 0.703,
  P: 0.581,
  Q: 0.705,
  R: 0.609,
  S: 0.551,
  T: 0.556,
  U: 0.664,
  V: 0.634,
  W: 0.863,
  X: 0.601,
  Y: 0.574,
  Z: 0.56,
  a: 0.544,
  b: 0.59,
  c: 0.489,
  d: 0.586,
  e: 0.549,
  f: 0.43,
  g: 0.565,
  h: 0.585,
  i: 0.282,
  j: 0.287,
  k: 0.555,
  l: 0.284,
  m: 0.847,
  n: 0.583,
  o: 0.586,
  p: 0.585,
  q: 0.587,
  r: 0.411,
  s: 0.492,
  t: 0.397,
  u: 0.582,
  v: 0.545,
  w: 0.791,
  x: 0.523,
  y: 0.551,
  z: 0.481,
  0: 0.606,
  1: 0.393,
  2: 0.522,
  3: 0.518,
  4: 0.602,
  5: 0.522,
  6: 0.558,
  7: 0.482,
  8: 0.56,
  9: 0.558,
  "!": 0.298,
  ".": 0.238,
  ",": 0.243,
  "'": 0.219,
  ":": 0.258,
  "?": 0.498,
  "-": 0.354,
};
// Anything not in the table (accents, emoji…) is assumed to be a wide letter.
const FALLBACK = 0.7;

export function textWidth(text, size) {
  let units = 0;
  for (const ch of text) units += ADVANCE[ch] ?? FALLBACK;
  return units * size;
}

/** Largest size (≤ max) at which `text` fits in `width`, with a small safety margin. */
export const fitSize = (text, width, max) =>
  Math.floor(Math.min(max, (width * 0.94) / Math.max(textWidth(text, 1), 0.01)));

/**
 * "Hey {name}!" on one line when it stays big; otherwise a smaller "Hey" with
 * the name on its own line, as large as fits.
 * @returns {{ text: string, size: number }[]}
 */
export function greetingLines(name, width, { max = 84, minOneLine = 56 } = {}) {
  const who = (name || "").trim() || "Player";
  const one = fitSize(`Hey ${who}!`, width, max);
  if (one >= minOneLine) return [{ text: `Hey ${who}!`, size: one }];
  return [
    { text: "Hey", size: Math.min(44, max) },
    { text: `${who}!`, size: fitSize(`${who}!`, width, max) },
  ];
}
