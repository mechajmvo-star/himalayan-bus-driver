# Changelog: Nepal visuals, houses, terrain and bus physics

## What changed

**Bus physics** (new `src/vehicleDynamics.ts`, updated `src/busPhysics.ts`)
- Steering uses a bicycle model with understeer. Yaw rate is capped by tyre grip and by a rollover limit of 0.42 g, so hairpins slow the bus down.
- Diesel torque follows a curve that peaks around 1500 rpm. Electric buses keep a flat factor.
- Mass depends on load: 70 kg per passenger plus 90 kg of roof luggage.
- Service braking peaks around 5.2 m/s² (about 0.53 g), scaled by grip and load. Holding the brake brings the bus to a full stop, which fixes the old creep.
- Engine braking scales with rpm and gear. Aerodynamic drag is included.
- Grade force is g·sin(θ). The old 1.15 multiplier is gone.
- Removed arbitrary tuning: 15.8 m/s² braking, the sine torque band, the 1.18 yaw multiplier, and the high-speed damping.
- Cockpit roll follows lateral acceleration. The front wheels turn visually with the steering angle.

**Nepali houses** (`scripts/build_models.py`, `assets/models/nepal_props.glb`)
- Three house variants replace the single prototype: tile roof with balcony, jhyal carved windows and shopfront; tin roof with ribbed sheets; concrete flat roof with a water tank and parapet.
- Houses are placed by cycling through the variants (`src/world.ts`).
- Each house is about 3,000 triangles (was about 8,000 before bevels were trimmed).

**Mountain terrain** (`scripts/gen_mountain_terrain.py`, `assets/textures/mountain_terrain*.png`)
- Terrain colour, normal and roughness maps are regenerated procedurally. The palette is muted, with shrub and grass tufts and rock strata.

**Sky and fog** (`src/world.ts`)
- Sunny horizon and fog colours shifted to a hazier Himalayan palette. Fog density is unchanged.

**Bundle**
- `dist/bundle.js` is rebuilt from `src/` and includes an inline sourcemap.

## Not verified

- **The game was not run in a browser.** Three.js and Rapier are not available in this environment, so the in-game look, Rapier collisions and how the new handling feels are untested.
- **Frame rate.** Each house is about 16 draw calls, up from about 10. Check FPS on your lowest target device. If it is tight, reduce the house count in `world.ts`.
- **Physics numbers** below come from a Node test harness that mirrors the `busPhysics.ts` logic. It does not run the Rapier integration. The harness is not included in the project.

## Physics check results (flat road, dry asphalt, 20 passengers unless noted)

| Test | Result |
|---|---|
| Local bus 0–40 km/h | 9.5 s |
| Local bus 0–60 km/h | 22.0 s |
| Local bus top speed on flat | 74 km/h |
| Sagarmatha 0–40 km/h | 8.4 s |
| Sagarmatha 0–60 km/h | 19.0 s |
| Sagarmatha top speed on flat | 78 km/h |
| Empty vs full local bus 0–40 km/h | 8.2 s vs 10.1 s |
| 8% grade, 60 s from 5 km/h | 28.6 km/h, gear 3 |
| 10% grade | 22.0 km/h, gear 3 |
| 12% grade | 19.0 km/h, gear 2 |
| 14% grade | 12.5 km/h, gear 1 |
| Stop from 40 km/h | 9.8 m in 2.0 s |
| Stop from 60 km/h | 23.8 m in 3.2 s |
| Hairpin speed at R = 10 / 15 / 25 / 40 m | 23 / 28 / 37 / 46 km/h |
| Minimum turning radius | 9.1 m |
| Understeer at 80 km/h | 30.5 m turn vs 25.7 m kinematic |

## Tuning

- `DRIVE_FORCE_SCALE = 11.5` in `src/vehicleDynamics.ts` sets acceleration. If the bus feels too slow in play, raise it and rerun the grade checks.
- `MAX_WHEEL_ANGLE_RAD`, `ROLLOVER_LAT_G` and `DRY_TYRE_MU` set steering feel and cornering limits.

## Rebuilding

- **Models:** `python3 scripts/build_models.py` needs Blender's `bpy` module. It rewrites all three GLBs. Only `nepal_props.glb` was regenerated for this change. The bus and traffic models are the originals.
- **Terrain:** `python3 scripts/gen_mountain_terrain.py <outDir>`, then copy the three PNGs into `assets/textures/`.
- **Bundle:** `src/` imports `@pillowfort/web-kit`, which is not in this zip. The bundle was rebuilt with the platform and audio code taken from the original `dist/bundle.js`. Rebuilding from `src/` needs the same shims.


---

# Second pass: suspension, exhaust, villagers, HUD layout

## Added

- **Body suspension** (`src/suspension.ts`). Damped springs for heave, pitch and roll replace the old first-order filters. Road bumps come from a deterministic profile per surface (about 3.5 mm on asphalt, 11 mm on gravel, 18 mm on broken road, and 2.6 times that in potholes). The bus model bobs by a few centimetres on bumps, and the camera follows. Pitch and roll still move the camera only; the bus model does not lean.
- **Diesel exhaust** (`src/world.ts`). Grey puffs rise from a roof-height pipe at the rear. They get denser with throttle and speed. Electric buses emit none. The pipe position is estimated and has not been checked against the model in a browser.
- **Walking villagers** (`scripts/build_models.py`, `src/npc.ts`, `src/world.ts`). Three clothing variants with articulated arms and legs. At every other village stop, one or two villagers pace along the road shoulder with a walk cycle. About 30% stand still. Only villagers within 160 m of the bus are updated and drawn. Each villager is six meshes.
- **Driving HUD layout** (`index.html`). Controls are sized with `clamp()` against the screen width and height. The left utility buttons sit in a 3-column grid. The manual gear buttons moved to a row above the pedals. Buttons are at least 44 px. In portrait, a "rotate your phone" prompt replaces the HUD, because the game is designed for landscape.
- **Tests** (`tests/`): physics, motion, and HUD layout, with a README.

## Verified here

- **HUD layout** (Chromium, measured): 36 of 36 landscape layouts are clean, from 640×360 to 1280×720, across all four steering and transmission combinations. There are no overlaps, nothing is off-screen, and every button is at least 44 px. Before this pass, 0 of 36 were clean.
- **Motion maths** (14 checks): stable under erratic input and a 2-second hitch. The result is the same at 30, 60 and 144 fps. Heave stays under 5 cm on gravel at 10 m/s. Pacing stays in range and turns at the ends. The walk cycle is correct.
- **Driving physics** (`tests/dynamics.check.ts`): unchanged in this pass, and all checks still pass.
- **Assets**: `nepal_props.glb` was regenerated. Every prop root is present (houses, shop, stupa, pine, petrol pump, passenger, sign, km stone) and so are the three villagers with their pivots. A Blender render of the villagers was checked.
- **Build**: `dist/bundle.js` rebuilt from `src/`. Syntax check passes.

## Already in the project (checked, not changed)

| Requested | Status |
|---|---|
| Hills, mountains, forests, rivers, waterfalls, valleys | Present (`world.ts`). Terrain texture regenerated in the first pass. |
| Steep up and downhill roads | Present. Grade force now g·sin(θ). |
| Narrow mountain roads, cliffs, landslides, rocky roads | Present: cliff sections without guardrails, landslide zones, broken road surface. |
| Bridges and suspension bridges | Present: suspension, steel truss, concrete and single-lane timber bridges, with river and waterfall. |
| Nepali villages and houses | Houses upgraded in the first pass (three styles). Villagers added in this pass. |
| Dashboard, steering wheel, seats, mirrors, cabin | Present in the bus model. |
| Headlights, brake lights, indicators | Present (bus and traffic models; HUD toggles). |
| Engine sound | Present (`audio.ts`). |
| Manual gears, grip, friction, weight | Present; physics upgraded in the first pass (load-dependent mass, grip by surface and weather). |
| Collision | Present: damage from sudden deceleration. |
| Traffic: buses, cars, trucks, motorcycles, jeeps | Present (`traffic.ts`). |
| Oncoming traffic and traffic AI (yield, honk, brake) | Present. |
| Bus stops and passengers | Present. |
| Day and night cycle | Present (`applyEnvironment`; time advances in career mode). |
| Rain, snow, wet road | Present: rain and snow particles, wet-road reflections, grip reduced in weather. |
| Touch controls | Present. Layout fixed and measured in this pass. |
| Camera switching | Present. |

## Not done, or not verifiable here

- **The game was not run in a browser.** Three.js and Rapier are not available in this environment. Villagers, exhaust, suspension and the new HUD layout are untested in motion.
- **No frame-rate or draw-call measurement.** Houses are about 16 draw calls each. Villagers are six each, and only the ones near the bus are drawn. Exhaust and dust are single point-cloud draws. Please profile on your lowest target device.
- **Rollover** is handled by a lateral-acceleration cap and a rolled-over detection. There is no tipping simulation.
- **Bus body lean** is not applied to the bus model. Only the camera leans.
- **Android devices** were not tested. Only Chromium layout was measured.
- **Type checking** used stub typings for `three` and Rapier. Most errors are missing-module types. No real type error was found in the new code.
- **Re-running the Blender generator** rewrites all three GLBs. Only `nepal_props.glb` changed in this pass. The bus and traffic models are unchanged.

## Files changed in this pass

- `src/suspension.ts` (new), `src/npc.ts` (new)
- `src/busPhysics.ts`: spring-based body motion, heave on the bus model, exhaust call
- `src/main.ts`: camera follows heave
- `src/world.ts`: exhaust pool, villager spawn and update, imports
- `scripts/build_models.py`: villager builder and calls
- `assets/models/nepal_props.glb`: regenerated
- `index.html`: HUD layout, rotate prompt
- `dist/bundle.js`: rebuilt
- `tests/` (new)
