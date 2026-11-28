# Explorer spikes (plan Task 2)

Run 2026-11-24 23:51-23:54 +0700, desktop explorer v0.199.0-alpha, driven through the explorer MCP. Code: `src/spikes.ts` (temporary, removed in Task 8). Mobile check not run yet.

| # | Risk | Result | API used | Decision |
| --- | --- | --- | --- | --- |
| a | Read player position, grounded check | PASS. Floor y 0.08, jump reads y 0.84 `grounded=false`. On a platform (y 1.18) the flag is false while the explorer says grounded. | `Transform.getOrNull(engine.PlayerEntity).position`, `y < 0.4` | Keep `y < 0.4` as "on arena floor" only: floor hazards apply to the floor, not platforms (matches design). |
| b1 | Avatar rides a moving platform | PASS. Avatar x 12.07 <-> 17.87 at y 1.18, repeated, no fall, yoyo does not stall. | `Tween.setMove(e, from, to, ms)` + `TweenSequence.create(e, { sequence: [], loop: TweenLoop.TL_YOYO })` | Phase-2 moving platforms allowed. Static fallback not needed. |
| b2 | Avatar on a tilting platform | PASS. +-10 deg tilt, avatar stable at y 1.18, drift +-0.05 m. | `Tween.setRotate(e, qFrom, qTo, ms)` + yoyo sequence | Tilting parts allowed on the boss body. |
| c | Click entity, teleport player | PASS. Instant move (19,0,16) -> (8,0.08,8). Hover text shows. | `pointerEventsSystem.onPointerDown({ entity, opts: { button: InputAction.IA_POINTER, hoverText } }, cb)`, `movePlayerTo({ newRelativePosition })` from `~system/RestrictedActions` | Use for respawn to checkpoints and the final-blow click. |
| d | Hold E for N seconds | PASS. Held 2.6 s -> one log; held 1 s -> none. | `inputSystem.isPressed(InputAction.IA_PRIMARY)` accumulated per frame | Use for pylon and vent charging. |
| e | Play a sound on an event | PARTIAL. Click handler runs, AudioSource created (ready, 0.4 s, spatial), playback not confirmed; re-triggering via `getMutable().playing = false/true` is deduped by CRDT. | `AudioSource.create` | Use `AudioSource.playSound(entity, url)` for every SFX (exists in SDK 7.33 `AudioSource.d.ts`). Confirm audible in Task 8. |

Notes:
- Reading `Transform` of a tweened entity via MCP `get_entity_details` jumps around; do not use it for timing checks.
- Open: mobile check (hold E, jump, click) with `npm run start -- --mobile`; audio playback via `playSound`.
