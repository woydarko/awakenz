# Overload finale: floating platforms and relay beams

Date: 2026-11-29. Status: draft for owner approval. Deadline context: jam submission closes 2026-11-30 23:59 UTC, deploy freeze after that.

## Intent

The climb is not the last beat any more. After the head core takes its hits, the core tears loose and a ring of
floating platforms rises around the titan. The titan attacks whatever platform the player stands on, so the player
never stops moving, and the player wins by charging three relays that fire beams into the core. The third beam is
the climax: all beams converge, the core swells and detonates, then the existing collapse and victory play.

Why: the owner wants a real final-boss climax ("harus beneran klimaks"), with effects that impress. Boss Mechanics is
the first tie-breaker and World Design & Presentation is a judged criterion.

## Goals

- A new phase `overload` between `final` and `collapse`.
- The final takes **6** head-core hits (FINAL_CORE_HITS 10 -> 6); the 6th starts `overload` instead of `collapse`.
- The player must keep moving: the platform under them is always the next target.
- Win by charging 3 relays; each fire visibly damages the core; the 3rd triggers a big detonation.
- Fix the double head core: once the core floats, the head shows an empty, dark socket, not a second glowing ball.

## Non-goals

- No shooting in `overload` (avoids the known third-person aim problem; the relays do the damage).
- No moving platforms (static colliders; only their rise, fall and return are tweened).
- No new GLB models or Blender re-export.

## Anti-goals (a failure even if it works)

- The full run goes over the 5-minute jam rule.
- A player cannot tell where to go next, or gets hit by something they never saw coming.
- The phase can soft-lock (no relay reachable, every platform down at once, respawn on a platform under attack).

## Constraints

- Game rules in `src/logic/` (pure TS, no `@dcl` imports), tunables in `src/logic/constants.ts`, tests with `npm test`.
- Particles: at most 8 emitters and 1000 live particles in the scene. Today there are 7 emitters (760). Add at most one.
- The full run must stay under 5 minutes. The 6-hit final saves a few seconds, and `overload` adds about 40 s. The playtest must measure it.
- Deploy must be done by 2026-11-30 20:00 UTC, with the owner signing it. Leave margin before the freeze.
- `docs/` is public: no personal data.

## Approaches

| | How the player wins | Trade-off |
|---|---|---|
| **A. Relay overload (picked)** | A relay lights on one platform. Stand on it about 1.2 s and it beams the core. Do this 3 times, and the 3rd beam detonates the core | Active goal plus constant dodging. Clear climax. Logic close to the existing pylon charge. Needs beam VFX |
| B. Survive | Platforms fall one by one for about 40 s, then one point-blank shot on the core | Cheapest, but the player is passive and the timer feels flat |
| C. Reflect | The boss fires orbs; the player shoots them back into the core | Most skill-based, but brings back the aim problem. Riskiest for the deadline |

The owner picked A (2026-11-29).

## Design

### Arena

- **Core position.** The floating head core is at about (24, 24.8, 23.2) in world space: the head's kneel pose plus a 2.2 m float.
- **Ring.** 8 square platforms, 4.5 m wide and 0.6 m thick, with their top at y 18. They sit on a ring of radius 10 m around (24, ·, 23.2). The gap between neighbours is about 3 m, which a running jump clears.
- **Entry.** One platform sits on the +z side, about 2.7 m past the back-deck edge (z 30.5), so the player hops on from the deck.
- **Clearance.** The ring stays clear of the planted right forearm, which is about 14.7 m from the centre. The builder confirms in the Explorer that no platform clips the titan.
- **Arrival.** When `overload` starts, the platforms rise from below the floor (tween about 1.5 s, dust at each). Their edges glow cyan, and they have colliders.

### Attack: core lance (continuous pressure)

- **Lock-on.** Every `LANCE_EVERY_MS` the core locks onto the platform the player stands on. If the player is on the deck or in the air, it locks the platform nearest them.
- **Telegraph.** For `LANCE_TELEGRAPH_MS`, a red ring on that platform closes and a thin red aim line runs from the core to it.
- **Strike.** A thick red-white lance (an emissive cylinder) flashes from the core to the platform. It throws dust and sparks, and costs a heart if the player is still on the platform.
- **Down time.** The platform cracks and drops: it tweens down, its collider goes off, and it returns `PLATFORM_DOWN_MS` later.
- **Escalation.**
  - After relay 1, a second lance targets a random other platform that is up, half a period offset.
  - After relay 2, the period shortens (`LANCE_EVERY_MS` × 0.75).
- **No soft-lock.**
  - At most 3 platforms are down at once; a lance never targets a 4th.
  - The lit relay's platform is never down when it is lit.

### Relays (the win condition)

- **Lighting.** One relay is lit at a time. It lands on an up platform at least 2 ring steps from the player's current one, and is marked by a tall cyan beacon column (like the transform beacon) and a cyan ring.
- **Charging.** Standing on the lit relay fills its charge over `RELAY_CHARGE_MS` (1200 ms). The fill shows as the ring closing inward plus rising sparks. Leaving resets the charge.
  - `RELAY_CHARGE_MS` is shorter than `LANCE_TELEGRAPH_MS`, so a player who lands as a telegraph starts can finish, then must leap off. That leap is the beat.
- **Relay fires (1 and 2).**
  - A cyan beam goes from the relay to the core and the core flashes white.
  - The core cracks visibly: its colour steps from red to orange to white-hot, and it pulses larger.
  - The titan staggers (existing `flinch(stagger)`) and plays a voice/sfx line.
  - The next relay lights.
- **Relay 3 fires: the climax.**
  - **0–1.2 s, beams converge.** The two earlier relay platforms re-fire, so three beams converge. The core swells (scale ×2.2), flashes white, its embers go to full rate, rumble.
  - **1.2 s, detonation.** A white flash sphere expands and fades, a one-shot particle explosion (the new 8th emitter, about 200 particles, additive) goes off, and chunks fling outward. Banner "CORE DESTROYED", voice `defeat`.
  - **After the detonation.** The platforms fall away. The existing `CollapseStarted` / `fallApart` / `Victory` follow unchanged.
- **Run timer.** The run timer stops at the 3rd relay fire, not at the last head hit.

### Falling, hits and respawn

- **Falling.** The floor stays live. Falling costs one heart and respawns the player at the `shoulder` checkpoint. The player hops onto the ring from the deck again.
- **Death.** At 0 hearts the respawn is the same. Relays already fired stay fired, and only the lit relay's charge resets.
- **Assist.** Assist mode (after `ASSIST_DEATHS`) scales `LANCE_EVERY_MS` and `LANCE_TELEGRAPH_MS` by `ASSIST_FACTOR`, the way the existing hazards do.
- **Clean start.** When `overload` starts: no smash, no blade sweep, no core open/shut cycle, and the steam and jets stay off.

### Double head core fix

The head GLB bakes in a glowing ball (`core_head` in `assets/source/titan_parts.py`). The primitive head core used to sit
on top of it and hid it; the float exposes it.

- **Fix.** Add a dark metal socket cap as another head marker (`marker('head', HEAD_CORE_LOCAL, …)`, radius about 0.65, `COLOR.dark`). It is hidden until `FinalStarted`, then shown.
- **Why a cap.** No Blender re-export so close to the deadline.

### HUD and audio

- **Objective.**
  - During `overload`: `Charge the glowing relay  N/3`.
  - While charging: `Hold still...`.
  - When the lance is on the player's platform: warn `Move! It is locked on your platform`, like the existing slam/rain warning.
- **Phase label.** The banner on entering `overload` is `CORE BREACH`.
- **Audio.** Reuse the existing sfx (`charge`, `rumble`, `shield_break`, `vent_break`, `arc_hit`) and voice lines. No new audio.

### Logic shape (proposal; builder may adjust)

- **`FightState` additions:**
  - `platDownMs: number[]` (0 = up)
  - `lance: { platform: number; remainingMs: number } | null`, plus an optional second lance
  - `lanceCooldownMs`
  - `relay: number | null`
  - `relayChargeMs`
  - `relaysFired`
- **Events:**
  - `OverloadStarted`
  - `LanceTelegraph { platform }`, `LanceFired { platform }`
  - `PlatformDown { platform }`, `PlatformUp { platform }`
  - `RelayLit { platform }`, `RelayFired { platform; n }`
  - `CoreDetonated` (then the existing `CollapseStarted`)
- **Which platform the player is on.** A pure function of the player position and `PLATFORM_POS` (2D square test plus a y band).
- **Constants:**
  - `PLATFORM_POS`, `PLATFORM_SIZE_M`, `PLATFORM_DOWN_MS`
  - `LANCE_EVERY_MS` (about 2600), `LANCE_TELEGRAPH_MS` (about 1500)
  - `RELAY_CHARGE_MS` (1200), `RELAY_COUNT` (3)
  - `DETONATE_MS` (1200)

### Tests (logic, `npm test`)

- **Entering the phase:**
  - 6 head hits start `overload`, not `collapse`.
  - `overload` starts with every platform up and one relay lit at least 2 steps from the player.
- **Lance:**
  - It targets the player's platform. It hits only if the player is still on it at fire time.
  - The platform goes down and comes back after `PLATFORM_DOWN_MS`.
  - Never more than 3 platforms are down at once, and the lit relay's platform is never down.
- **Relays:**
  - The charge needs `RELAY_CHARGE_MS` of continuous standing; leaving resets it.
  - Three fires lead to `CoreDetonated`, then `collapse`. The timer stops at the 3rd fire.
- **Falling.** A fall in `overload` respawns at `shoulder`, and `relaysFired` is kept.
- **Playtest copy.** Update the objective texts in `tests/playtest.test.ts`.

### Verification

- **Explorer, using a temporary debug preset** like the one used 2026-11-29, removed before commit:
  - The ring placement clears the titan.
  - The lance telegraph and strike read in third person.
  - The relay is visible from the deck.
  - Capture the climax with `capture_sequence`.
- **Full run on a fresh start, timed under 5 minutes.**

### Cut path (time-boxed)

- **Checkpoint 2026-11-30 12:00 UTC.** If `overload` is not playable end to end, ship only the socket-cap fix plus the 6-hit final, which still ends in `collapse`. Leave `overload` out.
- **Smaller trims, in order, if time runs short:**
  1. Second lance.
  2. Beam convergence: fire only the 3rd beam.
  3. Relay count 3 -> 2.

### Docs to keep consistent

- PRD F-09 (final blow) and TESTING.md need updating.
- The README "how to play" and the itch page text mention the final. Update them too.

## Left to the builder

- Exact ring radius and heights after the Explorer clearance check, and the platform look (primitives with cyan edge strips, matching the arena style).
- How the beams are built (a stretched emissive cylinder aimed with `Quaternion.fromToRotation`, plus sparks from the existing dust/aura emitters).
- Tuning numbers within the 5-minute budget.

## Calls I made (owner to check)

- The lance comes from the floating core, not the hands: the left arm cannot reach the far side of the ring.
- No shooting in `overload`; the relays deal the damage.
- Respawn goes to the existing `shoulder` checkpoint, and fired relays persist through deaths.
- The double-core fix is a dark socket cap, not a model re-export.
