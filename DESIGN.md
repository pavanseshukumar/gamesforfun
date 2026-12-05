---
name: Playzo
description: Bite-size games starring a cast of original animal buddies, for children aged 5 to 8.
colors:
  ink: "#141414"
  ink-soft: "#3D3D3D"
  ink-mute: "#6B6B6B"
  paper: "#FFFFFF"
  hairline-lilac: "#F1EEF6"
  star-gold: "#FFB800"
  danger-red: "#D93B3F"
  buddy-mochi: "#B08CFF"
  buddy-bun: "#FFB3CF"
  buddy-rex: "#EE4B57"
  buddy-pom: "#D2905A"
  buddy-pengu: "#4C8DFF"
  buddy-kit: "#FF8A3D"
  buddy-peep: "#FFD23F"
  buddy-koko: "#9FAEC4"
  buddy-hop: "#7ED957"
  buddy-hoot: "#3FBFC9"
  buddy-ollie: "#D94FD1"
  buddy-bao: "#F3F0EA"
  buddy-ellie: "#6A55F0"
  buddy-ziggy: "#EEF0F6"
  buddy-nova: "#9DB4FF"
typography:
  display:
    fontFamily: "Baloo2_800ExtraBold (Baloo 2 ExtraBold)"
    fontSize: "44pt"
    fontWeight: 800
    lineHeight: 1.25
  headline:
    fontFamily: "Baloo2_800ExtraBold (Baloo 2 ExtraBold)"
    fontSize: "36pt"
    fontWeight: 800
    lineHeight: 1.25
  title:
    fontFamily: "Baloo2_800ExtraBold (Baloo 2 ExtraBold)"
    fontSize: "26pt"
    fontWeight: 800
    lineHeight: 1.25
  card-title:
    fontFamily: "Baloo2_800ExtraBold (Baloo 2 ExtraBold)"
    fontSize: "16pt"
    fontWeight: 800
  body:
    fontFamily: "Baloo2_500Medium (Baloo 2 Medium)"
    fontSize: "16pt"
    fontWeight: 500
    lineHeight: 1.375
  body-small:
    fontFamily: "Baloo2_500Medium (Baloo 2 Medium)"
    fontSize: "12pt"
    fontWeight: 500
  subtitle:
    fontFamily: "Baloo2_600SemiBold (Baloo 2 SemiBold)"
    fontSize: "16pt"
    fontWeight: 600
    lineHeight: 1.375
  label:
    fontFamily: "Baloo2_700Bold (Baloo 2 Bold)"
    fontSize: "16pt"
    fontWeight: 700
rounded:
  chip: "16px"
  art-window: "20px"
  shelf-card: "26px"
  card: "28px"
  showcase-inner: "32px"
  modal: "36px"
  showcase: "38px"
  pill: "999px"
spacing:
  hairline: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  gutter: "20px"
  section: "22px"
  shelf: "26px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "16px 28px"
  button-primary-inverse:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "16px 28px"
  button-soft:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "16px 28px"
  button-ghost:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "14px 28px"
  button-icon:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "48px"
  card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.card}"
    padding: "16px"
  shelf-card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.shelf-card}"
    padding: "8px"
  showcase-card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.showcase}"
    padding: "6px"
    height: "288px"
  stat-pill:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "8px 14px"
  list-row-chip:
    rounded: "{rounded.chip}"
    size: "44px"
---

# Design System: Playzo

## Overview

**Creative North Star: "The Buddy's Playroom"**

Every screen is a room painted in the colour of the child's own buddy. The player's buddy colour (one of fifteen flat, saturated fields) floods the whole screen edge to edge, lit by one soft white pool of light near the top. On that field sit bright white objects: rounded cards, pills and round medallions, each lifted by the same soft lilac-navy shadow. Inside the white objects, games show up as gradient art windows, and the drawn animal buddies lean out of them. Ink-black type in one rounded family, Baloo 2, does all the talking.

The system is toy-like but considered: chunky radii, generous gutters, big ExtraBold headlines in normal case, and a single black pill that always means "go". Colour comes from the buddies and the games, never from chrome; the chrome is white, ink and shadow. Motion is calm: things fade up and ease into place with a smooth cubic ease-out, and nothing springs, wobbles or overshoots.

Game screens use their own soft three-stop gradient backdrop (`BACKDROPS`) instead of the buddy field, so each game has a room of its own while keeping the same white-card, ink-type, black-pill language.

**Key Characteristics:**
- Full-bleed buddy colour field with one radial white light pool on every hub screen (Home, Games, Dress up, Profile, Trophies, Settings, onboarding).
- White rounded objects (cards, pills, round medallions) under one shared soft shadow.
- Games appear as diagonal two-stop gradient art windows framed in white, with their buddy breaking the frame.
- One typeface, Baloo 2, in four weights; headlines ExtraBold at 1.25x line height, normal case.
- Black pill as the single primary action; white pill as the friendly second choice.
- Calm ease-out motion only (120 / 220 / 500 ms), respecting reduce-motion.

## Colors

A white-and-ink chrome that lets two sources of colour do all the work: the player's buddy and each game's own gradient.

### Primary
- **Playroom Ink** (`ink`): every headline, body text on light surfaces, the primary pill, the progress-bar fill and the count badge. Text on a buddy field takes Playroom Ink unless the buddy is dark (`toneFor` switches to white below 0.12 relative luminance; no buddy in today's cast is that dark).

### Secondary
- **The Buddy Fields** (`buddy-mochi` through `buddy-nova`): the fifteen buddy base colours, each the full-screen field for hub screens when that buddy is the player's. Mochi Lilac is also the launch colour: native splash, root view and onboarding stack background, so launch never flashes another colour. Each buddy also has a `light` and `dark` partner in `src/games/buddies.js` used inside the mascot drawings.
- **Game gradients** (per game, `colors` in `src/games/registry.js`): a two-stop diagonal gradient per game, plus an `accent` for that game's progress fill on shelf cards. These are content colour, not chrome.

### Tertiary
- **Star Gold** (`star-gold`): the star icon wherever stars are counted (stat pill, progress labels, results). It is the only reward colour.

### Neutral
- **Paper White** (`paper`): every card, pill, medallion, tab bar and the white frame around gradient art.
- **Soft Ink** (`ink-soft`) and **Muted Ink** (`ink-mute`): secondary text on white cards (taglines, details, the "/ total" half of a count).
- **Hairline Lilac** (`hairline-lilac`): row dividers inside white cards and the empty track of progress bars on white.
- **Warning Red** (`danger-red`): destructive rows only (icon and title), on a pale red chip.

### Named Rules
**The Buddy Owns the Room Rule.** Hub screens are painted in the player's buddy colour via `BuddyField` / `BuddyScreen`, never a fixed brand colour; text tone on the field always comes from `toneFor(buddy)`, never a hard-coded ink.

**The White Chrome Rule.** UI surfaces are Paper White with Playroom Ink content. Saturated colour belongs to buddies, games, category medallion icons and stars, not to cards, bars or buttons.

## Typography

**Display Font:** Baloo 2 ExtraBold (`Baloo2_800ExtraBold`)
**Body Font:** Baloo 2 Medium / SemiBold / Bold (`Baloo2_500Medium`, `Baloo2_600SemiBold`, `Baloo2_700Bold`)

**Character:** One round, bubbly family carries everything from the 72pt score to the 10pt tag. Weight, not a second face, makes the hierarchy.

### Hierarchy
- **Display** (ExtraBold, 44pt, 1.25x): screen titles on hub pages ("Games", Profile, Settings), set via `display(44)` in the buddy tone.
- **Headline** (ExtraBold, 36 to 40pt, 1.25x): showcase game titles, modal titles; scores go up to 72pt.
- **Title** (ExtraBold, 26pt, 1.25x): shelf and section headers on the field.
- **Card title** (ExtraBold, 16pt): game titles on shelf cards; section labels at 15pt.
- **Body** (Medium 12 to 16pt; SemiBold 15 to 16pt for subtitles and taglines on colour): descriptive text. Taglines on gradients use ink at 78% opacity.
- **Label** (Bold, 16pt): button labels, progress labels (Bold 12 to 13pt with 1.35x line height).

### Named Rules
**The Tall Line Box Rule.** Baloo's line box is about 1.6em; headlines always go through `display(size)` (1.25x line height, `includeFontPadding: false`) and never below 1.25x, or ascenders clip.

**The Named Font Rule.** Weight is chosen by font family name (`font-body`, `font-body-semi`, `font-body-bold`, `font-body-black`, or `FONTS`), never by `fontWeight`, which custom fonts ignore.

## Layout

A single scrolling column on a full-bleed field. The page gutter is 20pt (`px-5`) on every hub screen; horizontal rails (spotlight, shelves) pad their content by the same 20pt so cards line up with headers and bleed off the right edge to signal scroll. Spacing runs on a 4pt grid: 8pt inside small cards, 12 to 14pt between cards in a rail, 16pt card padding, 22pt between stacked sections, 26pt between shelves. Scroll content clears the floating tab bar with about 150pt of bottom padding. Wide screens cap the showcase card at 520pt rather than stretching it. Touch targets stay at 44pt or more (icon buttons 48pt, list-row chips 44pt, text buttons 44pt min height).

### Named Rules
**The Rail Rule.** Collections scroll sideways in rails whose first card aligns to the 20pt gutter and whose last card runs off-screen; vertical grids of uniform tiles are not the library pattern.

## Elevation & Depth

A lifted system: everything white floats on the field with one shared soft shadow, and depth inside cards comes from translucent white light pools rather than more shadows. The field itself is flat colour with a single radial white glow.

### Shadow Vocabulary
- **Card lift** (`cardShadow`: colour #1A1A40, opacity 0.12, radius 18, offset 0/8, Android elevation 6): every white card, pill, icon button and medallion.
- **Tab bar lift** (colour #6A3FD6, opacity 0.26, radius 24, offset 0/12, elevation 14, plus a 1pt rgba(138,92,255,0.16) outline): the floating tab pill and Surprise button only, so the bar reads above any field.
- **Modal scrim** (rgba(20,20,30,0.45)): behind the end-of-round modal.

### Named Rules
**The One Shadow Rule.** White surfaces use `cardShadow` and nothing else; the only stronger lift is the tab bar. No hard offset shadows, no coloured glows on cards.

**The Light Pool Rule.** Depth on colour comes from soft translucent white circles (12 to 22% white) bleeding off a corner, and on the field from the radial glow (62% to 0% white); not from darker gradients or inner shadows.

## Shapes

Everything is round. Pills (fully rounded) for every button, tag, stat and progress bar; circles for icon buttons, medallions and "Jump back in" cards; large soft corners on cards that grow with the card: 16pt chips, 20pt art windows, 26pt shelf cards, 28pt section cards, 32 to 38pt showcase, 36pt modal. A gradient window sits inside a white frame whose radius is the window's radius plus the frame padding (32 inside 38 with 6pt padding), so the frame reads as an even rim. Mascots are the one shape allowed to break a frame: they overlap the top edge of showcases and modals.

## Components

### Buttons
Chunky, pill-shaped and pressable; each one shrinks slightly (0.94 by default, 0.97 for big cards) on press with a 120ms ease-out, plus a light haptic and tap sound.
- **Shape:** full pill (999).
- **Primary:** Playroom Ink fill, white Bold 16pt label, optional 18pt Ionicon, 16 x 28pt padding. Disabled at 35% opacity; loading swaps the icon for a spinner.
- **Primary inverse:** white pill with ink label, for dark buddy fields.
- **Soft:** white pill with `cardShadow` and ink label: the friendly second choice beside a primary.
- **Ghost:** 2pt ink outline pill. **Text:** plain Bold ink label, 44pt minimum height.
- **Icon button:** 48pt white circle with `cardShadow`, ink Ionicon at 44% of size, optional ink count badge with a white rim.

### Chips and tags
- **Stat pill:** white pill with shadow, star-gold star, ExtraBold ink count with the total in muted ink.
- **Status tag:** small white pill with ExtraBold ink text on a gradient ("New for you").

### Cards / Containers
- **Corner Style:** 28pt for section cards, 26pt for shelf cards (see Shapes).
- **Background:** Paper White.
- **Shadow Strategy:** `cardShadow` (see Elevation).
- **Border:** none; list rows inside are divided by Hairline Lilac 1pt rules.
- **Internal Padding:** 16pt for section cards; 8pt for shelf cards whose art window fills the top.
- **Rows:** 44pt rounded-square icon chip tinted at 12% of the row colour, Bold title, Medium muted detail, trailing chevron.

### Navigation
A floating white pill tab bar (64pt high) with three icon-only tabs and a separate round Surprise button filled with the cotton-candy gradient and a 3pt white rim. The open tab's icon fades from lilac grey (#B9B0D0) to its own colour in 200ms; no background highlight, no squeeze. Stack pages (Profile, Trophies, Settings) open with a white round back button at top left and a 44pt display title in the buddy tone.

### Game showcase (signature)
A 288pt white-framed card (38pt outer radius, 6pt rim) holding the game's diagonal gradient, two white light pools, an ExtraBold 36pt title, SemiBold tagline, star progress with an ink-on-15%-ink bar, and an inline black Play pill. The game's buddy (150pt, cheering) leans 58pt out above the top edge. Showcases snap sideways with the next card peeking; white page dots stretch from 8 to 22pt as their card centres.

### Shelf
A round white medallion (34pt) with the category's Ionicon in its colour, a 26pt display title and a count in the buddy tone, then a rail of shelf cards: tall (158pt wide, art window on top), wide (272pt, square art left, progress bar in the game's accent) or mini (round gradient portrait). Art windows show the buddy standing at the bottom edge, still (not animated).

### Mascots
The fifteen buddies are drawn SVG characters (`Mascot`) with moods (happy, cheer, wow, cool), optional outfits and a silhouette mode. They are the only illustration in the system and appear wherever a game or the player is represented.

## Do's and Don'ts

### Do:
- **Do** paint hub screens with `BuddyScreen` / `BuddyField` and take text colour from `useBuddyTone().tone`.
- **Do** put every surface in Paper White with `cardShadow`, and every primary action in the Playroom Ink pill (`PrimaryButton`).
- **Do** set headlines with `display(size)` and body text with the named Baloo 2 families.
- **Do** frame game art as a gradient window inside a white rim, with the game's buddy in or breaking out of it.
- **Do** move things with `settle(to, DURATION.*)` (cubic ease-out; 120 / 220 / 500 ms) and enter with plain timed fades (`FadeIn`, `FadeInDown`), staggered 70 to 80ms.
- **Do** use Ionicons for UI glyphs and the `Mascot` buddies for character art.

### Don't:
- **Don't** use springs, `springify()`, `Easing.back` or any overshoot.
- **Don't** introduce a second typeface or set weight with `fontWeight`.
- **Don't** set a headline line height below 1.25x.
- **Don't** use emoji as icons or art; reuse the buddies.
- **Don't** colour chrome (cards, bars, buttons) with saturated hues; colour belongs to buddies, games, medallion icons and stars.
- **Don't** add hard offset shadows or a second card shadow.
