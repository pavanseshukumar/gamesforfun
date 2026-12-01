---
version: 1
slug: "src-components-animatedsplash-js"
primary_target: "src/components/AnimatedSplash.js"
related_targets: ["src/app/onboarding/index.js","src/app/onboarding/sign-in.js","src/app/onboarding/verify.js","src/components/onboarding/OnboardingScreen.js"]
---

# Splash + first-run intro

Scope: the launch splash (`src/components/AnimatedSplash.js`) and the first-run intro
(`src/app/onboarding/*`, `src/components/onboarding/*`). Mode: Persuade (first impression; the
action is "start playing"). Audience: a child of 5–8 with a parent beside them. Platform: adaptive
(Android + iOS, one visual language; safe areas, system back and swipe-back must keep working).

Constraints: Baloo 2 only; no spring/bounce/overshoot; buddies are the drawn SVG cast; ink-black
pill primary buttons; grown-up tasks clearly marked; sign-in is demo-mode email OTP.

## Direction contract

THESIS: The child meets their buddy before anything else, and the whole screen becomes that
buddy's colour. Refuses the category default of a logo splash followed by feature slides and a
sign-up form.

OWN-WORLD: One full-bleed colour field per buddy (its light tone pooling behind the buddy,
deepening to its base colour at the edges), one oversized buddy with a soft offset ground shadow,
Baloo 2 ExtraBold headlines in ink (white only on Pengu's navy), white rounded controls, ink pill
primary action. No sunburst, confetti, stickers, bubbles or emoji.

STORY: Swipe to meet the cast and claim one ("This is my buddy!"), tell it your name, then a
grown-up saves the stars with an email code or carries on as a guest. The child understands
"this buddy is mine" within the first screen.

FIRST VIEWPORT: Top: small PLAYZO wordmark left, three slim step bars right. Centre: the current
buddy at roughly 55% of screen width on a soft halo, ground shadow beneath, round prev/next
buttons at both edges. Below: buddy name at display scale, one-line personality, a row of colour
dots as the page indicator. Bottom: full-width ink pill "This is my buddy!" and a quiet "I already
have an account" link.

FORM: Buddy First, list position 2 of 7; seed:ba5f81bbfe512fa3. Signature interaction: swiping
floods the field from one buddy's colour to the next in step with the finger. Motion grammar:
calm ease-out only; the splash buddy rises into the exact spot the intro buddy occupies, so the
splash hands off to the intro without a cut. Raise from the brick-instructions challenger:
arrows, dots and step bars teach every step without needing words.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Native splash image (`assets/splash-icon.png`) still carries the old art; its background colour
  is matched to the field, the image itself needs regenerating with the icon script.
