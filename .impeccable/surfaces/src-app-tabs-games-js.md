---
version: 1
slug: "src-app-tabs-games-js"
primary_target: "src/app/(tabs)/games.js"
related_targets: ["src/components/games/Spotlight.js","src/components/games/Shelf.js"]
---

# Games

Scope: the Games tab (`src/app/(tabs)/games.js`, `src/components/games/*`). Mode: Operate (a child
picks a game to play). Audience: a child of 5–8, a parent sometimes browsing. Platform: adaptive.
Keeps every arcade game reachable, star progress, Endless for level-less games, the player's buddy
colour field (same as Home). Removes the filter chips and sort toggle: shelves replace them.

## Direction contract

THESIS: The Games tab is a toy shop window, not a catalogue: each day a few games are spotlit as
big feature cards whose whole top is a picture of the game being played, and the rest sit on
themed shelves you flick sideways. Refuses the category default of filter chips over a uniform
two-column tile grid.

OWN-WORLD: The established Playzo world (DESIGN.md): the player's buddy colour field; white
framed cards; each game's gradient window holding an authored scene of how the game plays with its
buddy inside (GameArt); ink Baloo 2 ExtraBold titles; black pill Play; white shelf medallions with
a coloured Ionicon; white stars pill. No emoji as icons.

STORY: The child sees today's spotlight game and its buddy, taps Play (or swipes to two more
picks); below, a "Jump back in" shelf when they have played before, then Action, Puzzle and
Brain shelves; taps any card to play.

FIRST VIEWPORT: Top: "Games" large title in the buddy tone, a white stars pill at right. Below,
a showcase card the width of the screen minus the next card's peek (tablets: two cards and a
peek): its top is a wide window showing the game's scene and buddy, under it the title, tagline,
star progress and the black Play pill; page dots under it. Then "Jump back in" (returning players)
and the Action shelf.

FORM: Spotlight + shelves, pinned by the user ("Featured game spotlight", "Shelves by category");
the visual world is the established Playzo language already in code (an established world, inherited per new-work, so no world roll ran). seed: none (unavailable): the surface roll was skipped because the user pinned the structure.
Shelves use three card shapes for rhythm: tall (Action, Brain), wide (Puzzles), mini rounds (Jump
back in). Per the user's follow-up ("show the game in the image… do the same for every game"),
every game has its own scene; the showcase shows it full width instead of a buddy breaking out of
the frame. "NEW" tags show only once the player has played something. Signature interaction:
swiping the showcase, the active page dot stretches. Motion grammar: calm ease-out only; one
staggered fade-up as the screen first reveals.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
