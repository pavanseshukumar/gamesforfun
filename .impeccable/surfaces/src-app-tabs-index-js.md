---
version: 1
slug: "src-app-tabs-index-js"
primary_target: "src/app/(tabs)/index.js"
related_targets: ["src/components/home/TodayPath.js"]
---

# Home

Scope: the Home tab (`src/app/(tabs)/index.js`, `src/components/home/*`). Mode: Operate (a child
starts today's play). Audience: a child of 5–8. Platform: adaptive. Keeps daily goals, the daily
puzzle and the streak; level/XP lives on Profile. Background: the player's own buddy colour field,
continuing the intro.

## Direction contract

THESIS: Home is today's little adventure: the day's goals and puzzle are numbered stops on a
dotted path the child's own buddy walks, ending at the bonus gift. Refuses the category default
of a greeting over a stack of cards and a game carousel.

OWN-WORLD: The player's buddy colour field (BuddyField, toneFor text), a white dotted path, round
white-ringed stop badges in each game's colour (green tick when done), small white stop cards
with ink text and an ink Play pill, a gold gift at the path's end, Baloo 2 ExtraBold heading.

STORY: The child sees "Hey Sam!", their streak, and their buddy standing on the next stop; taps
Play on that stop; comes back to claim stars and watch the buddy move on; all games sit below
the path.

FIRST VIEWPORT: Top: "Hey Sam!" with "Today's adventure" under it, streak flame chip and
trophies bell at right. Below: the winding path with stops 1–3 (goals) and 4 (daily puzzle),
buddy standing on the next unfinished stop, the gift at the end; the game shelf begins below
the fold.

FORM: Today's Path, list position 3 of 7; seed:04e523f60c7160bc. Signature interaction: when a
stop is claimed, the buddy walks along the path to the next stop. Motion grammar: calm ease-out
only, one staggered fade as the path first appears.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
