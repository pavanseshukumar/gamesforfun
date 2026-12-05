/** The buddy cast: name and colours (drawn by components/Mascot.js). */
export const MASCOTS = {
  mochi: { name: "Mochi", base: "#B08CFF", light: "#DCCBFF", dark: "#7E58E0" },
  bun: { name: "Bun", base: "#FFB3CF", light: "#FFE3EE", dark: "#E57FA6" },
  rex: { name: "Rex", base: "#EE4B57", light: "#FFA8AE", dark: "#B42232" },
  pom: { name: "Pom", base: "#D2905A", light: "#F2C79E", dark: "#A3622F" },
  pengu: { name: "Pengu", base: "#4C8DFF", light: "#B8D4FF", dark: "#2A5FD8" },
  kit: { name: "Kit", base: "#FF8A3D", light: "#FFC9A0", dark: "#E0601A" },
  peep: { name: "Peep", base: "#FFD23F", light: "#FFF3A8", dark: "#E8A400" },
  koko: { name: "Koko", base: "#9FAEC4", light: "#E2E8F2", dark: "#6B7B96" },
  hop: { name: "Hop", base: "#7ED957", light: "#C8F7A8", dark: "#45A62A" },
  hoot: { name: "Hoot", base: "#3FBFC9", light: "#B4F0F2", dark: "#1F8C99" },
  ollie: { name: "Ollie", base: "#D94FD1", light: "#F6B5F1", dark: "#A82BA1" },
  bao: {
    name: "Bao",
    base: "#F3F0EA",
    light: "#FFFFFF",
    dark: "#CFC7BA",
    accent: { base: "#5DC983", light: "#B5EFC8", dark: "#2F9A57" }, // bamboo
  },
  ellie: { name: "Ellie", base: "#6A55F0", light: "#BDB2FF", dark: "#4433C4" },
  ziggy: {
    name: "Ziggy",
    base: "#EEF0F6",
    light: "#FFFFFF",
    dark: "#BCC1D0",
    accent: { base: "#8E929E", light: "#CDD0D8", dark: "#5E626E" }, // graphite
  },
  nova: { name: "Nova", base: "#9DB4FF", light: "#DCE5FF", dark: "#6A82E6" },
};

/**
 * A buddy's colours for the app around it (aura, buttons, the Surprise orb, tab
 * backdrop): its body colours, or its own `accent` set when its body is
 * near-white, so the white buddies don't all glow alike. The accent is drawn on
 * the buddy too (Bao's bamboo; Ziggy's grey muzzle and limbs), so the glow matches.
 */
export const accentOf = (key) => {
  const m = MASCOTS[key] ?? MASCOTS.mochi;
  return m.accent ?? m;
};

/**
 * Buddy ids from the app's first cast, mapped to the buddies that replaced
 * them (every buddy is now an animal). Used to move saved choices across (see the store's migrate) and to
 * draw something sensible if an old id ever reaches the Mascot component.
 */
export const LEGACY_BUDDIES = {
  // the first cast
  zip: "kit",
  bloop: "koko",
  gloop: "rex",
  pip: "bun",
  sunny: "pom",
  // the non-animal buddies of the second cast
  blink: "peep",
  bolt: "koko",
  zuzu: "hop",
  spike: "kit",
  wobble: "hoot",
  // a turtle and a lion tried in the fifteen-buddy cast, swapped for Nova
  shelly: "nova",
  leo: "nova",
};
