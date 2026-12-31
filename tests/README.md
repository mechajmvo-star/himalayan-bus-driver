# Tests

These checks run outside the game. None of them starts the 3D game, because three.js and Rapier are not bundled here.

| File | What it checks | How to run |
|---|---|---|
| `dynamics.check.ts` | Bus driving math: acceleration, grades, braking, hairpin speeds, turning radius, understeer | `npx esbuild tests/dynamics.check.ts --bundle --platform=node --format=esm --outfile=/tmp/dyn.mjs && node /tmp/dyn.mjs` |
| `motion.check.ts` | Body suspension (heave, pitch, roll) and villager pacing and walk cycle | `npx esbuild tests/motion.check.ts --bundle --platform=node --format=esm --outfile=/tmp/motion.mjs && node /tmp/motion.mjs` |
| `hud-layout.cjs` | Driving HUD layout in Chromium at landscape phone sizes: overlaps, off-screen controls, targets under 44 px | `npm i playwright && node tests/hud-layout.cjs` |

`hud-layout.cjs` does not need the game to run. It loads `index.html`, shows the HUD, applies the same display rules as `src/ui.ts`, and measures the boxes.
