# Overload Finale Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After the 6th head-core hit, a new `overload` phase: a ring of floating platforms, a core lance that keeps striking the player's platform, and three relays whose beams detonate the core before the existing collapse.

**Architecture:** Rules in `src/logic/fight.ts` (new `stepOverload`, pure, tested). Visuals in a new `src/scene/overload.ts` (platforms, relay marker, lance, beams, blast) driven from `src/systems/fight.ts` events and `sync`. Socket cap is one more head marker in `src/scene/boss.ts`.

**Tech Stack:** Decentraland SDK7 7.33 (ECS, Tween, ParticleSystem), TypeScript, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-overload-finale-design.md`

## Global Constraints

- Logic files: no `@dcl` imports; tunables in `src/logic/constants.ts`; imports end in `.ts`.
- At most 8 particle emitters, sum of `maxParticles` at most 1000 (today 7 / 760; the blast adds 1 / 200).
- Full run under 5 minutes, including onboarding and ending.
- Cut checkpoint 2026-11-30 12:00 UTC: if overload is not playable end to end, ship only the socket cap and the 6-hit final (final still goes to `collapse`).
- Never commit a debug preset; `grep -rn "DEBUG-PRESET" src` must be empty before every commit.
- Commit and push straight to `main`. No deploy (owner signs it).

## Review Focus

1. Player stands on the lit relay when the lance strikes it. Expect a hit, the platform goes down, and the relay relights on another up platform with its charge reset (no relay on a down platform).
2. Player is on the deck or in the air when a lance is chosen. Expect it to lock the nearest up platform, never throw, never target nothing forever.
3. Player dies or falls mid-phase. Expect a respawn at `shoulder`, `relaysFired` kept, and the lance not instantly on the entry platform (grace on respawn = existing `invulnMs`).
4. The 3rd relay fires while a lance is in flight. Expect lances to stop, no hit during detonation, and the timer to stop at the fire.
5. Down-platform cap. With 3 down, expect no lance to target a 4th (that cycle skips).

---

### Task 1: Overload rules (logic + tests)

**Files:**
- Modify: `src/logic/types.ts` (Phase, HitCause, FightState, FightEvent)
- Modify: `src/logic/constants.ts` (new block after the final constants)
- Modify: `src/logic/fight.ts` (`initialState`, `stepFinal` end, new `stepOverload`, `step` dispatch, `copyState`)
- Modify: `src/logic/hud.ts` (`phaseLabel`, `objectiveText`, `hitLabel`)
- Create: `tests/overload.test.ts`
- Modify: `tests/victory.test.ts`, `tests/combat.test.ts`, `tests/playtest.test.ts` (final now leads to overload)

**Interfaces:**
- Produces:
  - `Phase` gains `'overload'`; `HitCause` gains `'lance'`.
  - `FightState` gains `platDownMs: number[]` (length `PLATFORM_POS.length`, 0 = up), `lance: { platform: number; remainingMs: number } | null`, `lance2` (same shape), `lanceCooldownMs: number`, `relay: number | null`, `relayChargeMs: number`, `relaysFired: number`, `detonateMs: number | null`.
  - Events: `OverloadStarted`, `LanceTelegraph { platform; second: boolean }`, `LanceFired { platform; second: boolean }`, `PlatformDown { platform }`, `PlatformUp { platform }`, `RelayLit { platform }`, `RelayFired { platform; n }`, `CoreDetonated`.
  - `export function platformAt(p: Vec3): number | null` and `export function nearestPlatform(p: Vec3, down: number[]): number` in `fight.ts`.
- Constants (exact):
  - `FINAL_CORE_HITS = 6`
  - `RING_CENTER = { x: 24, y: 18, z: 23.2 }`, `RING_RADIUS_M = 10`
  - `PLATFORM_POS: Vec3[]`: 8 entries; index i at angle i·45°, `x = 24 + 10·sin`, `z = 23.2 + 10·cos`, `y = 18` (top surface). Index 0 is +z, by the back deck.
  - `PLATFORM_SIZE_M = 4.5`, `PLATFORM_DOWN_MS = 4000`, `MAX_PLATFORMS_DOWN = 3`
  - `OVERLOAD_GRACE_MS = 2500` (platforms rising before the first lance)
  - `LANCE_EVERY_MS = 2600`, `LANCE_TELEGRAPH_MS = 1500`, `LANCE_FAST_FACTOR = 0.75`
  - `RELAY_CHARGE_MS = 1200`, `RELAY_COUNT = 3`, `DETONATE_MS = 1200`

- [ ] **Step 1: Write the failing tests in `tests/overload.test.ts`**

A helper `ov(over)` returns `{ ...initialState(), phase: 'overload', bossHp: 0, introSeen: true, timerRunning: true, checkpoint: 'shoulder', relay: 4, ...over }`; `on(i)` = `input({ playerPos: PLATFORM_POS[i] })`.
  - `6th head hit starts overload, every platform up, relay lit at least 2 ring steps away`: final with `coreHits: FINAL_CORE_HITS - 1`, player at `PLATFORM_POS[0]`, click head. Expect events to include `CoreHit`, `OverloadStarted`, and `RelayLit`; `phase === 'overload'`; `platDownMs` all 0. Ring distance from 0 to the relay is at least 2 (`min(|a-b|, 8-|a-b|)`).
  - `lance locks the player's platform and hits only if still there`: `ov({ lanceCooldownMs: 0 })` on(2). Expect a `LanceTelegraph` with `platform: 2`. Run `LANCE_TELEGRAPH_MS` on(2): expect `LanceFired`, a `PlayerHit` with cause `'lance'`, `PlatformDown 2`, and `platDownMs[2] > 0`. Same again but move on(3) after the telegraph: no `PlayerHit`.
  - `platform comes back after PLATFORM_DOWN_MS`: platform 2 down. Expect `PlatformUp 2` within `PLATFORM_DOWN_MS + 100`.
  - `never more than MAX_PLATFORMS_DOWN down`: `platDownMs` with 3 down (indices 5, 6, 7 at 3000), player on(2), lance due. Expect no `LanceTelegraph` that frame.
  - `lance from deck or air targets the nearest up platform`: player at `CHECKPOINT_POS.shoulder`. Expect a `LanceTelegraph` whose platform equals `nearestPlatform(shoulder, platDownMs)`.
  - `relay charges only while standing on it; leaving resets`: on(relay) `RELAY_CHARGE_MS - 100`, then one frame on(relay+1). Expect `relayChargeMs === 0` and no `RelayFired`.
  - `relay fires, next relay lights elsewhere`: on(relay) `RELAY_CHARGE_MS + 50`. Expect `RelayFired { n: 1 }`, then `RelayLit` on a different up platform, `relaysFired === 1`.
  - `struck relay relights`: player charging on the relay platform when the lance fires there. Expect `PlatformDown`, then `RelayLit` on another platform, `relayChargeMs === 0`.
  - `third relay detonates: timer stops, lances stop, collapse after DETONATE_MS`: `ov({ relaysFired: 2, lance: { platform: 4, remainingMs: 200 } })` on(4) through the charge. Expect `RelayFired n 3`, `timerRunning === false`, and no `PlayerHit` for `DETONATE_MS`. Then `CoreDetonated` and `CollapseStarted`, `phase === 'collapse'`.
  - `fall in overload respawns at shoulder and keeps relays`: `ov({ relaysFired: 1 })` with the player on the floor (y 0, inside the arena, outside `FOOT_SAFE`). Expect `Respawn` at `CHECKPOINT_POS.shoulder`, `relaysFired === 1`.

- [ ] **Step 2: Run `npm test`.** Expect the new file to fail (missing exports or phase).

- [ ] **Step 3: Implement.**
  - **Constants and types:** as above. `copyState` copies `platDownMs`, `lance` and `lance2`.
  - **Leaving the final:** where `stepFinal` today hits `FINAL_CORE_HITS`, set instead:
    - `phase = 'overload'`, `phaseMs = 0`, `coreHits = 0`
    - `smash = null`, `armState = 'idle'`
    - `platDownMs` all 0, `lanceCooldownMs = OVERLOAD_GRACE_MS`, `relaysFired = 0`
    - Push `OverloadStarted`, then call `lightRelay(s, pos, events)`.
  - **Dispatch:** `step` calls `stepOverload` in the same position as `final` (before the `!inArena` pause).
  - **`stepOverload(s, input, dt, events)`, in this order:**
    1. Detonation countdown, if under way: count down; at 0, push `CoreDetonated`, then the `collapse` setup and `CollapseStarted` exactly as `stepFinal` does today; return.
    2. Count platforms back up (`PlatformUp`).
    3. `stepFall`.
    4. Step the lances. For each `lance` / `lance2`: count down; at 0, push `LanceFired`. If `platformAt(pos) === platform`, apply the hit with cause `'lance'`. Then set `platDownMs[platform] = PLATFORM_DOWN_MS` and push `PlatformDown`. If `platform === s.relay`, re-light the relay.
    5. Cooldown and target choice:
       - The main lance targets `platformAt(pos) ?? nearestPlatform(pos, s.platDownMs)`.
       - Skip the cycle if that platform is down or the down count is at `MAX_PLATFORMS_DOWN`.
       - The period is `LANCE_EVERY_MS × (relaysFired >= 2 ? LANCE_FAST_FACTOR : 1) × (assist ? ASSIST_FACTOR : 1)`. The telegraph is `LANCE_TELEGRAPH_MS` (× `ASSIST_FACTOR` in assist).
       - When `relaysFired >= 1`, `lance2` starts half a period later on the up platform `(main + 3) % 8`, stepping forward to the next up platform, never the player's.
    6. Relay charge. On the relay, add `dt`; otherwise set the charge to 0. At `RELAY_CHARGE_MS`:
       - `relaysFired++` and push `RelayFired`.
       - If `relaysFired === RELAY_COUNT`: `timerRunning = false`, `detonateMs = DETONATE_MS`, clear `lance` and `lance2`.
       - Otherwise call `lightRelay`.
  - **`lightRelay`:** start from `(playerPlatform + 4) % 8`, or from the nearest platform's +4 if the player is not on one. Walk ±1 outward to the first up platform with ring distance ≥ 2. Set `relay` and `relayChargeMs = 0`, and push `RelayLit`.
  - **`platformAt`:** `|x - px| ≤ PLATFORM_SIZE_M/2 + 0.3`, `|z - pz| ≤ PLATFORM_SIZE_M/2 + 0.3`, and `17.4 ≤ y ≤ 21`, for an up platform only.
  - **HUD copy:**
    - `phaseLabel('overload') = 'OVERLOAD'`
    - `objectiveText`: `relayChargeMs > 0` gives `'Hold still'`; otherwise `` `Charge the glowing relay  ${relaysFired}/3` ``
    - `hitLabel.lance = 'Core lance. Keep moving'`

- [ ] **Step 4: Update the old tests.**
  - `combat.test.ts:102` and `victory.test.ts:54/75`: the last head hit now gives `['CoreHit', 'OverloadStarted', 'RelayLit']` and `phase === 'overload'`.
  - The collapse-timing assertions move to the detonation test in `overload.test.ts`.
  - Golden path in `victory.test.ts`: after `final`, loop `until(phase !== 'overload', () => input({ playerPos: s.relay === null ? SAFE : PLATFORM_POS[s.relay] }))`. The expected phases add `'overload'` before `'collapse'`.
  - `playtest.test.ts`: add `overload: 'OVERLOAD'` to the label map.

- [ ] **Step 5: Run `npm test`.** Expect all to pass.

- [ ] **Step 6: Commit** `feat(overload): ring platforms, core lance and relays in the logic`, then push.

### Task 2: Socket cap and core swell (boss scene)

**Files:** Modify `src/scene/boss.ts`, `src/scene/bossAnim.ts`.

**Interfaces:**
- Produces:
  - `BossRefs.socketCap: Entity`
  - `export function setCoreSwell(mult: number): void` in `bossAnim.ts`. In `animateBoss`, the head core's scale becomes its pose scale × `mult`, eased toward it over ~150 ms.

- [ ] **Step 1: Add the socket cap.** `socketCap = marker(RIG_CORES.head.part, RIG_CORES.head.local, d(RIG_CORES.head.radius * 1.08), COLOR.dark, { shape: 'sphere' })`, hidden at build.
- [ ] **Step 2: Add `setCoreSwell`.** A module variable; `resetBossAnim` sets it back to 1.
- [ ] **Step 3:** `npm run build` with no type errors. Commit `feat(boss): socket cap for the floated head core, core swell`, then push.

### Task 3: Overload visuals (`src/scene/overload.ts`)

**Files:** Create `src/scene/overload.ts`. Modify `src/scene/effects.ts` (export `dustAt`, already exported; reuse).

**Interfaces:**
- Consumes:
  - `PLATFORM_POS`, `PLATFORM_SIZE_M`, `RING_CENTER` (Task 1)
  - `part`, `show`, `paint`, `COLOR` (arena.ts)
- Produces, `OverloadRefs`:
  - `plats: Entity[]`: one root per platform, with a box collider (`collider: true`), a dark-metal top and cyan edge strips as children.
  - `relayCol`: a tall cyan column, alpha 0.3.
  - `relayRing`: a cyan disc that shrinks as it charges.
  - `lanceAim`: a thin red cylinder.
  - `lance`: a thick red-white cylinder.
  - `lanceRings: Entity[2]`: red closing rings.
  - `beams: Entity[3]`: cyan cylinders.
  - `flash`: a white sphere, alpha.
  - `blast`: a ParticleSystem entity, one-shot style via the `active` toggle, `maxParticles 200`, `PSB_ADD`, sphere radius 1.5, speed 8–16, lifetime 1.2, white-to-orange.
- Functions:
  - `buildOverload(): OverloadRefs`. Everything starts hidden; the platforms sit at y -8.
  - `raisePlatforms(o)`: tween each platform to `PLATFORM_POS.y - 0.3` (its top at 18) over 1500 ms, staggered 80 ms.
  - `setPlatform(o, i, up)`: tween up over 600 ms, or down to y -8 over 500 ms. The collider leaves with the platform.
  - `setRelay(o, i: number | null, charge01: number)`
  - `setLanceAim(o, slot: 0 | 1, from: Vec3 | null, to: Vec3, ms: number)`: the line plus the closing ring.
  - `strikeLance(o, from: Vec3, to: Vec3, later)`: the thick beam for 250 ms, then hide.
  - `fireBeam(o, k: number, from: Vec3, to: Vec3, ms: number, later)`
  - `flashBlast(o, at: Vec3, later)`: the flash sphere tweens scale 1 → 30 over 900 ms and fades out; the blast emitter turns on for 150 ms.
  - `dropAllPlatforms(o)`
  - `resetOverload(o)`
- A beam between two points: a cylinder at the midpoint, scaled `(w, len, w)`, rotated with `Quaternion.fromToRotation(Vector3.Up(), dir)`.

- [ ] **Step 1:** Write the module.
- [ ] **Step 2:** `npm run build` with no type errors.
- [ ] **Step 3:** Commit `feat(overload): platform ring, lance, relay and blast visuals`, then push.

### Task 4: Wire events (`src/systems/fight.ts`, `src/ui.tsx`)

**Files:** Modify `src/systems/fight.ts`, `src/ui.tsx:27`.

**Interfaces:**
- Consumes:
  - Task 1 events
  - Task 2 `socketCap`, `setCoreSwell`
  - Task 3 functions

**Event handlers:**
- `FinalStarted`: also `show(boss.socketCap, true)`.
- `OverloadStarted`:
  - `banner('CORE BREACH', 3000)`, `sfx('shield_break')`, `raisePlatforms`
  - `dustAt` each platform, staggered
  - Stop the arm visuals: `setBlade(null)`, `setSlapMark(null)`.
- `RelayLit`: `setRelay(i, 0)`, `sfx('charge')`.
- `LanceTelegraph`: `setLanceAim(slot, coreWorldPos, PLATFORM_POS[i], LANCE_TELEGRAPH_MS)`. If the player is on that platform, warn `'Move. It is locked on your platform'`.
- `LanceFired`: `strikeLance`, `impact(fx, PLATFORM_POS[i], 2.5, undefined, later)`, `sfx('vent_break')`.
- `PlatformDown` / `PlatformUp`: `setPlatform`.
- `RelayFired`:
  - `fireBeam(n-1, PLATFORM_POS[i], core, 700)`, `flinch(nowMs, true)`, `sfx('arc_hit')`, voice `hit_1` / `hit_2`.
  - Core colour by `n`: 1 orange (`#ff8a2a`, emissive 10), 2 white-hot (`#ffffff`, emissive 12).
  - `setCoreSwell(1 + 0.25n)`.
  - If `n === 3`:
    - Re-fire beams 0 and 1 from the stored relay platforms. Keep a local `firedFrom: number[]`.
    - `setCoreSwell(2.2)`, `sfx('rumble')`, `banner('OVERLOAD', 1200)`.
- `CoreDetonated`:
  - `flashBlast(core)`, `banner('CORE DESTROYED', 3000)`, `say('defeat')`
  - `show(boss.headCore, false)`, `setCoreSwell(1)`, `dropAllPlatforms`
  - Hide all beams and the lance.

**Other wiring:**
- `sync`:
  - `setRelay(o, s.relay, s.relayChargeMs / RELAY_CHARGE_MS)` when the relay or the charge changes.
  - The `setAura` condition becomes `final || overload`.
  - `coreWorldPos` = `Transform.get(boss.headCore).position`.
- The animation `mode` treats `overload` like `final` (`kneel`). The aim target is `null` in `overload`.
- `resetVisuals`: `resetOverload`, hide `socketCap`, `show(boss.headCore, true)`.
- `ui.tsx` `phase2`: add `'overload'`.

- [ ] **Step 1:** Implement the wiring.
- [ ] **Step 2:** `npm run build` and `npm test` both pass.
- [ ] **Step 3:** Commit `feat(overload): wire the finale into the fight system and HUD`, then push.

### Task 5: Explorer check, tune, timing

- [ ] **Step 1: Debug preset.** Add a temporary `// DEBUG-PRESET` in `initFight`: `final` with `coreHits: FINAL_CORE_HITS - 1`, vents broken, events replayed as on 2026-11-29. Shoot once to enter `overload`, or set the state straight to `overload` and replay `OverloadStarted` + `RelayLit`.
- [ ] **Step 2: Check in the Explorer** (`move_to`, `set_camera_pose`, `capture_sequence`):
  - No platform clips the titan.
  - The deck-to-platform 0 hop works (`walk`).
  - The telegraph line and ring read in third person.
  - The beams aim at the core.
  - The detonation is visible.

  Tune the constants or the positions as needed.
- [ ] **Step 3:** Remove the preset. `grep -rn "DEBUG-PRESET" src` must be empty. `npm run build` and `npm test` pass. Reload the scene.
- [ ] **Step 4: Full run.** Owner, or the Explorer from spawn: under 5 minutes. If over, apply the cut-path trims in spec order.
- [ ] **Step 5:** Commit `tune(overload): ...`, then push.

### Task 6: Docs

- [ ] **Step 1:**
  - PRD F-09: a final of 6 hits, then overload (relays ×3, detonation).
  - TESTING.md: add the overload checks and the new run time.
  - README "How to play" and `docs/` itch text: mention the platform finale.
  - `docs/hackathon/STATE.md`: phase row and redeploy pending.
- [ ] **Step 2:** Commit `docs: overload finale`, then push. Tell the owner: redeploy from Creator Hub and move the `submission` tag. Agents never deploy.
