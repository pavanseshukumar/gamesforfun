# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Children aged roughly 5–8, playing on a phone or tablet, usually with a parent nearby. The child
plays; the parent sets the app up (sign-in with an email one-time code, or "play as a guest") and
hands the device over. Copy a child reads must be short and friendly; anything that asks for an
email or account action addresses the grown-up.

## Product Purpose

Playzo is a collection of bite-size games (quick arcade rounds, puzzles, brain and physics games)
starring a cast of original animal buddies. Children pick a buddy, dress it up with items unlocked
by playing, earn stars, XP, trophies, streaks and daily goals. Success: a child can start playing
within seconds of opening the app, keeps coming back, and a parent trusts it enough to sign in.

## Positioning

Many small, polished games in one place, held together by one cast of buddies the child owns and
dresses up. Progress (stars, levels, outfits) belongs to the child's own buddy rather than to any
single game.

## Operating Context

First launch: animated splash → intro (Hello → email or guest → 6-digit code → pick buddy and
name) → home. Later launches: splash → home. Played in short sessions, often handed between a parent
and child. Touch only; children may tap fast and imprecisely.

## Capabilities and Constraints

- Expo / React Native app (Expo Router, Reanimated 4, NativeWind), shipped to Android and iOS at
  the same time with one shared visual language; also exports to web for previews.
- Email one-time-code sign-in is in demo mode (codes made on the device) until a real provider is
  wired in; guests keep progress on the device only.
- Ten original SVG animal buddies (Mochi, Bun, Rex, Pom, Pengu, Kit, Peep, Koko, Hop, Hoot) and
  wardrobe items are drawn in code (`src/components/Mascot.js`, `src/games/wardrobe.js`).
- Font: Baloo 2 throughout (user decision, Nov 2026).
- Motion: no springy or bouncy animation anywhere (user decision, Nov 2026); calm, eased motion.
- Undecided: real auth provider, store listing assets, whether web becomes a real product.

## Brand Commitments

- Name: Playzo. Storage key keeps the old name (`gamesforfun-v1`) to preserve saved progress.
- The animal buddy cast is the brand's heart; reuse it rather than adding emoji or stock art.
- Baloo 2 is the only typeface; no spring or bounce motion.
- The user wants the app to feel premium while staying kid-friendly; no other part of the
  existing look is binding.

## Evidence on Hand

- Game count, level count and features come from the code (`src/games/registry.js`,
  `src/games/library.js`). No reviews, ratings, press, user numbers or awards exist; never invent
  them.

## Product Principles

1. Playing starts fast: never put more than a few taps between a child and a game.
2. The buddy is the child's own: every surface that can show the player's buddy, does.
3. Grown-up tasks are clearly marked as grown-up tasks, in plain words.
4. Calm, confident motion and craft over noise: premium means considered, not busy.

## Accessibility & Inclusion

Young, pre- or early readers: large touch targets, short words, icons that support text, strong
contrast on anything a child must read. Respect the OS reduce-motion setting where motion is
decorative.
