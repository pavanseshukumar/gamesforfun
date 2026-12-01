---
version: 1
slug: "src-app-tabs-dress-up-js"
primary_target: "src/app/(tabs)/dress-up.js"
related_targets: ["src/components/dressup/Swatch.js"]
---

# Dress up

Scope: the Dress up tab (`src/app/(tabs)/dress-up.js`, `src/components/dressup/*`). Mode: Operate (a
child dresses their buddy). Audience: a child of 5–8. Platform: adaptive. Keeps: every wardrobe
item and its unlock rule (`src/games/wardrobe.js`), choosing a different buddy, taking everything
off, the player's buddy colour field. Decisions confirmed by the user: tapping a locked item lets
the buddy try it on for a moment with how to unlock it; the buddy picker is a compact strip under
the stage.

## Direction contract

THESIS: Dress up is a fitting room: the buddy stands on a lit podium centre stage and the
wardrobe is a drawer of close-up swatches below, each showing the item on the buddy at the spot
it's worn. Refuses the default of a grid of identical full-buddy cards with a tab bar on top.

OWN-WORLD: The established Playzo world (DESIGN.md): buddy colour field; a soft light pool and a
white oval podium under the buddy; white pill chips for what's worn; a white rounded drawer sheet
holding segmented slot tabs with counts and three-across swatches (tinted close-up windows,
ink ring when worn, lock badge and progress when locked); Baloo 2 ExtraBold title; Ionicons only.

STORY: The child sees their buddy big and wearing their outfit, taps swatches to try things on
(the buddy cheers), taps a locked one to preview it with "Unlocks at …", swaps buddy from the
strip, and takes items off from the chips.

FIRST VIEWPORT: Top: "Dress up" in the buddy tone, a white "4/19" items pill and the take-off-all
button at right. Centre: the buddy (about 55% of the width) on its podium with the light pool,
the buddy's name and the worn-item chips under it, then the buddy strip. The drawer's tabs start
just above the tab bar.

FORM: Fitting room, pinned by the user's request ("same premium look") and confirmed answers; the
visual world is the established Playzo language, inherited. seed: none (pinned) — "Try it on for
a moment", "Compact strip under the stage". Signature interaction: tapping a locked swatch puts it
on the buddy for a moment with an "Unlocks at …" card on the stage, then it comes off again.
Motion grammar: calm ease-out only; the buddy cheers on each change.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
