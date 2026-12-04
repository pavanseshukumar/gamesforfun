This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npm test                    # unit tests (Jest, jest-expo preset; tests live in __tests__/)
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run `npx expo lint` and `npm test` before declaring any task done; CI (.github/workflows/ci.yml) runs both plus a web build on every push. This project is plain JavaScript (no TypeScript).

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.js` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Project conventions (Playzo)

- **Design language:** bright gradient screens (`GradientScreen` + `BACKDROPS` in `src/theme.js`),
  ink-black text, white rounded cards with `cardShadow`, black pill primary buttons
  (`components/Buttons.js`). One rounded font family, Baloo 2: headlines via `display(size)`
  (ExtraBold, normal case, line height 1.25×), body text via `font-body`, `font-body-semi`,
  `font-body-bold` and `font-body-black` (names in `FONTS` in `src/theme.js`). Never rely on
  `fontWeight` with these custom fonts, and don't set a headline line height below 1.25× (Baloo's
  line box is tall and clips). `src/lib/fitText.js` holds Baloo's measured letter widths for name headlines. The mascots in `components/Mascot.js` are original SVG characters;
  reuse them rather than adding emoji art. `<Mascot silhouette="#rrggbb">` draws a buddy (and outfit) as a solid shadow. Pass `outfit` (from `useOutfit()`) wherever the
  player's own buddy appears; Dress-Up items are listed in `src/games/wardrobe.js` and drawn in
  `Mascot.js` (`Hat`, `Eyewear`, `Neckwear`).
- **Styling:** NativeWind v4 (Tailwind v3). Theme colors and font families live in `tailwind.config.js`.
  `className` works on core RN components (`View`, `Text`, `Pressable`, …) but **not** on
  Reanimated `Animated.*` components: give those inline `style`, and put Tailwind classes on a
  plain child or wrapper.
- **Animation:** Reanimated 4. Write shared values with `sv.set(...)` (not `sv.value = ...`) so
  the React Compiler lint rules pass; read `sv.value` inside `useAnimatedStyle`. Don't put a
  layout animation (`entering`/`exiting`) and an animated `transform` on the same view: nest them.
  Motion is calm: no springs, `springify()`, `Easing.back` or other overshoot anywhere. Move things
  with `settle(to, duration?)` from `src/lib/motion.js` (a smooth ease-out, safe in worklets; durations
  in `DURATION`), and use plain timed `entering` animations (`FadeIn`, `FadeInDown`, …).
  Looping decoration (idle buddies, bubbles, tickers) pauses while its screen is hidden: check
  `useScreenActive()` from `src/lib/useScreenActive.js` (tab screens stay mounted, games cover Home).
  Carousels draw only the page on show and its neighbours; long sideways shelves are windowed `FlatList`s.
- **Gestures:** react-native-gesture-handler v3. Prefer the hook API (`usePanGesture`, …).
  For instant taps (reaction games), use the responder props (`onStartShouldSetResponder` +
  `onResponderGrant`) rather than `Pressable.onPressIn`, which can drop very short taps on web.
- **Real-time games** (Bounce Buddy, Color Catch): keep the simulation in one shared value and
  step it in `useFrameCallback` with `sim.modify((s) => { "worklet"; ...; return s; })`. Render a
  fixed pool of sprites whose `useAnimatedStyle` reads from the sim, so React never re-renders per
  frame. Send discrete events (catch, land, game over) to JS with `scheduleOnRN` from
  `react-native-worklets`, through a stable `emit` callback that forwards to a handler ref.
- **Stepped games** (Hop Across `src/games/hopAcross/world.js`, Feed the Buddies `src/games/feed/logic.js`,
  Pattern Parade `src/games/parade/logic.js`, Kit's Burrow `src/games/burrow/logic.js`,
  Shadow Match and Where's Pom? under `src/games/{shadow,spot}/logic.js`):
  React-free rules with a test player (`autoHop`, `makeWaiter`) that checks every challenge level earns a
  star. Hop Across (hidden for now: `hidden: true` in the registry) is endless (registry `endless: true`, no level list): its rows mix pads, logs, diving
  turtles and islands, and in-run missions replace levels. The screen keeps the live game in a ref and draws from poses / a snapshot, never from the ref in render.
- **Worklets never call plain JS functions.** Anything run on the UI thread (`sim.modify`, frame
  callbacks, `useAnimatedStyle`, gesture callbacks without `runOnJS`) may only call functions marked
  `"worklet"`; work out values on the JS side first and pass numbers in. Calling a JS helper there
  crashes the app on device (this was Bounce Buddy's crash).
- **Launch flow:** the root layout waits for the store to hydrate (`lib/useHydrated.js`), shows
  `AnimatedSplash`, and gates `(tabs)` behind `Stack.Protected guard={onboarded}`. First run is the
  `src/app/onboarding/` stack, "Buddy First": `index` (swipe to meet and pick a buddy) → `name` →
  `sign-in` (a grown-up saves the stars by email, or "Play as a guest" finishes) → `verify` (6-digit
  code, finishes). `name` finishes directly when an account already exists; "I already have an
  account" (`sign-in?mode=back`) verifies, then `dismissTo("/onboarding")` so the child still picks a
  buddy. Settings → Replay intro clears `onboarded`. Intro buddies stand still and only blink (`bob={false}`), each in its own pose from
  `INTRO_POSES` in `BuddyField.js` (`<Mascot pose>`: down, up, wave, hi). Each step sits on `BuddyField` (the night
  shell: `NIGHT` gradient from `src/theme.js` with the buddy's colour as a soft aura behind the avatar;
  text on it is white, `toneFor` returns white) via
  `components/onboarding/OnboardingScreen.js` (a `KeyboardAvoidingView behavior="padding"` with the
  action pinned at the bottom); grown-up content goes in `GrownUpCard`
  (a glass card with a gold "For a grown-up" tag, the buddy on a lit `Stand` above it; pass `outfit` outside onboarding). Steps use the shell glass kit: glass `Field`s (`INPUT`
  colours), glass code boxes, `StageButton` back, gold current step bar, and `BuddyButton buddy={key}` for the
  main action; buddies stand on `Stand` (`components/Podium.js`). The stack dismisses the
  keyboard on every transition.
- **Splash:** `AnimatedSplash` spells PLAYZO in toy blocks (one per buddy colour, set down a little
  crooked) as a stage; then one to three random buddies arrive on top, each in a random way (`ACTIONS`:
  drop, walk, hop, roll, sway), lit by the first one's aura; then a plain fade. It ends when the last buddy
  has landed (`onShown`, after a short hold), not on a clock, because startup work can stall the first
  frames; `SPLASH_MAX_MS` caps it. The native splash, root view and onboarding stack background are all `NIGHT.base` (`#151233`) so launch
  never flashes another colour. When the splash starts leaving, `lib/launch.js` flips `revealed`;
  first screens key their entrance on it (tapping the splash skips it).
- **Sign-in:** email one-time codes via `src/lib/auth.js` (`requestCode`, `verifyCode`). It runs in
  `DEMO_MODE` (codes made on the device and shown on screen) until a real provider is wired in behind
  the same functions. The store keeps `account` (`{ email, signedInAt }` or null for guests);
  `src/app/account.js` signs in later from Settings. Copy addresses a grown-up: players are kids.
- **Daily goals:** `src/games/goals.js` picks the day's goals (seeded by date) and folds events into
  `goalStats`; the store calls `trackGoals` from `recordGame`, `recordLevel` and `recordDaily`, so new
  games count automatically. Pass personal records (e.g. `oddStreak`) in `records` to feed record goals.
- **Store selectors:** never return a fresh `{}`/`[]` fallback from a `useGameStore` selector (it
  re-renders forever, React error #185); use a module-level constant instead.
- **Tilt:** use `src/lib/useTilt.js`, which normalises the accelerometer sign across iOS, Android
  and web; always offer a drag fallback.
- **Seeded randomness:** `src/lib/random.js` (`createRng`, `hashString`) for anything that must be
  the same for every player, such as the daily puzzle.
- **Sound:** play effects with `sfx(name)` from `src/lib/sound.js` (respects the Sound setting;
  `popFor(tier)` gives combo-pitched pops). Clips live in `assets/sounds/` and are generated by
  `scripts/generate-sounds.py`; add a recipe there, regenerate, then register it in `CLIPS`.
  Players are created on first use and the least recently used are released past `MAX_LIVE`:
  Android only allows an app a few dozen AudioTracks, so never preload every clip.
  End-of-round jingles come from `GameOverModal` (pass `mood="success"` for rounds you complete).
- **Tab bar:** three tabs, Home (`(tabs)/index`, today's path), Games (`(tabs)/games`, the full
  library) and Dress up (`(tabs)/dress-up`), in a solid night glass pill, icon only (the open tab's icon fades
  from soft white to the player's buddy colour in 200ms, with a glowing dot beneath; no background
  highlight, no squeeze), plus the round Surprise (random game)
  button. Profile (`/profile`) is a stack screen opened from the player's buddy at the top of Home
  (with the new-trophy badge); Trophies (`/awards`) and Settings (`/settings`) open from Profile. Tab
  screens stay mounted between visits: never key them on focus. Expo Router 58 passes custom `tabBar`
  components `state`, `descriptors`, `emitter` and `navigateToTab(routeKey)`, with no `navigation`
  object. See `components/TabBar.js`. There is no swipe between tabs: a pager (react-native-pager-view)
  was tried and removed because on Android it stole the sideways drags of the game shelves.
- **Buddy pages:** Profile, Trophies and Settings use `components/BuddyPage.js` (Games and Dress up use its `BuddyScreen`) (the night
  `BuddyField` with the player's aura, like Home, back button, title in `useBuddyTone().tone`) with its `Section` cards and
  `Row` list rows, all dark glass (`Glass`, `GLASS`, `Kicker`, `IconChip`, `Segmented`, and `BuddyButton`, the primary pill in the buddy's own colours); text is white, muted text `MUTED`, gold `GOLD`. HexBadge takes `dark` on these screens. Segmented selectors use inline `borderRadius` styles, not state-switched classes.
- **Home:** a header (the player's buddy in an aura ring opening Profile, greeting, level, streak), then
  today's adventure: a heading with "n of m done" and gold segments over `components/home/QuestList.js`, the
  quest trail (a dotted path winds through a node per quest to the bonus gift, gold where walked; the
  player's buddy stands on the next node and walks the same cubic curves when one is done; that quest's row
  glows in the buddy's colour; rows are measured with `onLayout`), then a `Shelf` of games (most recent
  first). `home/useToday.js` turns the day's goals into quests. Below the trail, `home/DailyCard.js` shows the
  daily puzzle apart from the quests (it is never a goal) with its own streak (`dailyStreak` in
  `games/daily/logic.js`, alive until the day ends) and week strip (`components/daily/DailyBits.js`, shared
  with the Daily Puzzle screen).
  `components/Podium.js` is the lit glass podium (Dress up).
- **Haptics:** always go through `src/lib/haptics.js` (respects the settings toggle, no-op on web).
- **Leaving a game:** `GameHeader` asks "Leave the game?" before going back (header button, Android
  back, iOS swipe) via `useExitConfirm` in `components/ExitConfirm.js`; once a result sheet
  (`GameOverModal`) is showing, back leaves straight away. Replaces such as "Next level" pass through.
- **Level-based games** (Picture Slider, Maze Dash, Pipe Flow, Light It Up, Path Painter,
  Buddy Bridges, Shape Builder, Mirror Lights): use `components/LevelGrid.js` for the level
  select and the store's `levels` slice (`recordLevel(gameId, n, stars, score)`), then call
  `recordGame(gameId, totalStars, …)` so "best" is total stars. On a stage, level lists open with `StageLevelsHeader`
  (`components/stage/StageLevels.js`: the game buddy on a `Stand`, a "Levels" kicker, the title, a gold
  star bar); tiles are glass, the next one glows in the accent, perfect ones are gold; labels use `StageLabel`. Sliding-tile boards come from
  `src/games/sliding.js` (any N×N) and render with `components/SlidingBoard.js`.
  Buddy Bridges, Shape Builder and Mirror Lights (`src/games/mirrors/logic.js`: `trace` follows the beam) use the shared `components/LevelPuzzle.js`
  (level select, `useLevelComplete`, `LevelDoneModal`) and build each level lazily with `getLevel(i)`.
  For drags, measure from the pan's `onBegin` absolute position: its translation only starts once it activates.
  Buddy Bridges uses one board gesture: swipe from a house (`targetFor` picks the house it aims at), tap a bridge
  (`bridgeAt`) to remove it; houses themselves don't take touches.
  Picture Slider and Maze Dash star by time: each level has a `goal` in seconds, scored with
  `src/games/timeStars.js` and shown with `components/StarTimer.js` (the clock starts on the first move).
- **Challenge levels** (all other arcade games): `src/games/<id>/levels.js` exports `DEFAULTS` and
  `LEVELS` (`{ name, goal, config, metric, thresholds, lower? }`), registered in
  `src/games/challenges.js` and in the DEFAULTS map of `__tests__/challenges.test.js`. The screen
  reads them with `useChallenge(id)` (`?level=n` route param), wraps its game in a component keyed by
  the level, merges `{ ...DEFAULTS, ...level.config }`, and ends a level with
  `challenge.complete(stats)` + `ChallengeResult`. Use `Infinity` for a lower-is-better stat when
  the goal wasn't reached.
- **Adding a game:** create `src/app/games/<id>.js`, add an entry to `src/games/registry.js` (with a
  `category`: action, puzzle or brain; if it has its own level list, add it to `src/games/library.js`), use
  `GradientScreen`, `GameHeader` and `GameOverModal`, and pass the result of `recordGame(id, score, { xp, records })` to the modal. `GameOverModal` is the night
  result screen (the game's buddy on a `Stand` in its accent colour, a glass score panel, XP pills, an accent
  gradient button); pass `stars` (0–3) for level results to show big stars instead of a number, and keep
  `extra` a plain `Text` (it is recoloured for the night). The start screen (`StartCard`), the "Leave the game?" prompt
  and in-game moments use the same open layout from `components/stage/StageCard.js`: `NightScrim` (dimmed
  board + accent glow) behind `ThemedCard` (buddy on a `Stand`, content below, no card), `StageKicker`,
  `AccentButton` (accent gradient) and `GlassButton`.
