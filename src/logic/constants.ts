// All tunable game numbers live here, with units in the name.
import type { CheckpointId, Vec3 } from './types.ts'

export const BOSS_MAX_HP = 4

// Player
export const MAX_HEARTS = 3
export const INVULN_MS = 1000
export const MAX_DT_MS = 100

// Arena (scene base 0,0; 3x3 parcels)
export const GROUND_Y = 0
export const GROUNDED_EPS_M = 0.4
export const ARENA_CENTER: Vec3 = { x: 24, y: 0, z: 24 }
// 30 m (was 18, owner 2026-11-28: the fight circle felt cramped); the rim GLB is built at 18 m and scaled up.
export const ARENA_RADIUS_M = 30
// F-01 controls card: shown from load until the player enters the arena or this time passes, once per session.
export const CONTROLS_CARD_MS = 15000
export const SPAWN_POS: Vec3 = { x: 24, y: 1, z: -8 }
// Kneeling titan (assets/models/boss_rig.json anchors): boss origin BOSS_ORIGIN, turned 180 degrees, so a
// boss-local point (x, y, z) sits at world (24 - x, y, 25 - z) and boss-local boxes swap min/max on x and z.
export const BOSS_ORIGIN: Vec3 = { x: 24, y: 0, z: 25 }
// Arena checkpoint sits left of the gate, outside every pylon's PYLON_RANGE_M (playtest finding 5).
export const CHECKPOINT_POS: Record<CheckpointId, Vec3> = {
  arena: { x: 19.5, y: 0.2, z: 9 },
  // On the floor beside the planted hand's fingertips (behind-left of the titan), inside the safe circle.
  foot: { x: 12.6, y: 0.2, z: 33.9 },
  // Right shoulder pad (top y 15.6), outside ARM_ZONE and both steam zones.
  shoulder: { x: 30, y: 15.8, z: 23.2 }
}

// Intro and phase 1
export const INTRO_MS = 3000
export const FIRST_ATTACK_DELAY_MS = 2000
// 22 m: clear of the titan (body footprint <= 11 m from BOSS_ORIGIN), spread over the wider arena.
export const PYLON_RING_RADIUS_M = 22
// Front (-z), right (+x) and left (-x): the titan's crane arm and planted hand take the back half (titan v2).
const ring = (r: number, degs: number[]): Vec3[] =>
  degs.map((deg) => {
    const a = (deg * Math.PI) / 180
    return { x: ARENA_CENTER.x + r * Math.sin(a), y: 0, z: ARENA_CENTER.z - r * Math.cos(a) }
  })
// Each time the shield comes back AUGUR smashes the pylons and new ones rise in the next layout (owner 2026-11-28).
// All layouts stay in the front and side arcs (-100..100 degrees, 0 = toward the gate), clear of the titan.
export const PYLON_LAYOUTS: Vec3[][] = [
  ring(PYLON_RING_RADIUS_M, [0, 90, 270]),
  ring(18, [-60, 30, 95]),
  ring(25, [-95, -25, 60])
]
export const PYLON_POS: Vec3[] = PYLON_LAYOUTS[0]
export const PYLON_RANGE_M = 3
export const PYLON_CHARGE_MS: Record<1 | 2, number> = { 1: 2000, 2: 2500 }
// 9 s (was 6): the chest core faces -z, so the last pylon can be behind the boss (playtest finding 4).
export const SHIELD_DOWN_MS = 9000
export const DRAIN_DELAY_MS = 1500

// Phase 1 attacks and assist
export const ATTACK_INTERVAL_MS: Record<1 | 2, number> = { 1: 4000, 2: 2800 }
// Shockwave (owner 2026-11-28: one jump was too easy): a low wave to jump, then WALL_DELAY_MS later a 3 m energy wall
// that cannot be jumped, with one gap marked on the floor during the telegraph, ~90 degrees around from the player.
export const RING_TELEGRAPH_MS = 1400
export const WALL_DELAY_MS = 700
export const WALL_SPEED_MPS = 7
export const WALL_HEIGHT_M = 3
export const WALL_GAP_DEG: Record<1 | 2, number> = { 1: 60, 2: 45 }
export const WALL_GAP_OFFSET_DEG = 90
export const RING_SPEED_MPS = 6
export const RING_HIT_BAND_M = 0.7
export const SLAM_DELAY_MS = 1200
export const SLAM_RADIUS_M = 3
// Debris rain (third attack): the fist pounds the floor and RAIN_COUNT chunks fall on circles scattered around the
// player (one right under them), landing RAIN_STAGGER_MS apart after RAIN_DELAY_MS.
export const RAIN_COUNT = 5
export const RAIN_DELAY_MS = 1500
export const RAIN_STAGGER_MS = 250
export const RAIN_RADIUS_M = 2
export const RAIN_SPREAD_M = 5.5
// The slam is a floor attack: only players below this height are hit (owner playtest: hit on top of the boss).
export const SLAM_MAX_Y_M = 2.5
// Phase 1: standing on the seated boss (this high, this close to BOSS_ORIGIN) gets you shrugged off after SHRUG_MS.
export const ON_BOSS_Y_M = 2.5
export const BOSS_BODY_RADIUS_M = 11
export const SHRUG_MS = 1000
// Spark drone: bolts that must land on a core (chest per shield window, head in the final) to count as one hit.
export const CORE_HITS = 6
export const ASSIST_DEATHS = 2
export const ASSIST_FACTOR = 1.25

// Transform and phase 2 climb on the titan's body: planted right hand -> gauntlet steps -> shoulder pad -> back deck.
export const TRANSFORM_AT_HP = 2
export const TRANSFORM_MS = 6000
// No teleport at the transform (owner 2026-11-28): the player walks to the planted hand, shown by a beacon. The floor
// goes live FLOOR_GRACE_MS after the titan has risen, so there are TRANSFORM_MS + FLOOR_GRACE_MS to get there.
export const FLOOR_GRACE_MS = 6000
// Safe circle on the floor around the planted hand's fingertips (rig climbPath[0]); the rest of the floor is live.
export const FOOT_SAFE_POS: Vec3 = { x: 13.38, y: 0, z: 35.8 }
export const FOOT_SAFE_RADIUS_M = 3
// Stand spots on the back deck (top y 17) at each vent (rig ventPlates).
export const VENT_PLATE_POS: Vec3[] = [
  { x: 26.2, y: 17, z: 29.6 },
  { x: 21.8, y: 17, z: 29.6 }
]
export const VENT_CHARGE_MS = 1500
export const STEAM_ON_MS = 2000
export const STEAM_OFF_MS = 3000
// Warning before each burst; a burst costs at most one heart. A vent charges only while standing in its steam zone (= its plate).
export const STEAM_TELEGRAPH_MS = 1000 // was 700: too short to read without a floor marker (owner 2026-11-28)
export const STEAM_ZONES: { min: Vec3; max: Vec3 }[] = [
  { min: { x: 25.1, y: 16.6, z: 28.5 }, max: { x: 27.3, y: 20.5, z: 30.5 } },
  { min: { x: 20.7, y: 16.6, z: 28.5 }, max: { x: 22.9, y: 20.5, z: 30.5 } }
]
// Shoulder pad and back deck; entering it sets the shoulder checkpoint (gauntlet steps stay below y 15).
export const SHOULDER_ZONE: { min: Vec3; max: Vec3 } = {
  min: { x: 19.2, y: 15, z: 21.6 },
  max: { x: 31.8, y: 21, z: 30.6 }
}
// Forearm ramp hazards (review 2026-11-26 item 4). The ramp runs from the hand (16.3, 2.1, 35.6) up to the elbow
// (31.7, 10.7, 34.2); jets sit at 30% and 85% of it, the slap spot at 58%.
// Steam jets: each is on for JET_ON_MS out of every JET_PERIOD_MS (offsets differ), hissing JET_TELEGRAPH_MS first.
export const ARM_JET_ZONES: { min: Vec3; max: Vec3 }[] = [
  { min: { x: 19.9, y: 3.7, z: 33.4 }, max: { x: 21.9, y: 8.2, z: 36.9 } },
  { min: { x: 28.4, y: 8.4, z: 32.6 }, max: { x: 30.4, y: 12.9, z: 36.2 } },
  // Upper arm, on the narrow ridge between the elbow cap and the shoulder pad.
  { min: { x: 31.0, y: 12.5, z: 28.7 }, max: { x: 33.0, y: 17, z: 30.7 } }
]
export const JET_PERIOD_MS = 3000
export const JET_ON_MS = 1200
export const JET_TELEGRAPH_MS = 800 // was 500 (owner 2026-11-28)
export const JET_OFFSET_MS = [0, 1500, 750]
// Left-hand slap on the ramp, once per arm cycle (well before the deck sweep at the end of the cycle).
export const SLAP_POS: Vec3 = { x: 25.2, y: 7.1, z: 34.77 }
export const SLAP_RADIUS_M = 2.2
export const SLAP_AT_MS = 2400
// Second slap on the upper arm, later in the same arm cycle (review 2026-11-26: read the pattern, then go).
export const SLAP2_POS: Vec3 = { x: 31.4, y: 13.8, z: 28.3 }
export const SLAP2_AT_MS = 5000
export const SLAP_TELEGRAPH_MS = 1200
export const SLAP_IMPACT_MS = 300
export const ARM_PERIOD_MS = 8000
export const ARM_TELEGRAPH_MS = 1500
export const ARM_SWEEP_MS = 1200
// The sweep is a red-hot blade crossing the back deck from +x to -x over ARM_SWEEP_MS; it hits only within this
// distance of the blade (owner 2026-11-28: the whole deck used to hurt at once, with nothing visible there).
export const BLADE_HALF_M = 1.2
// Back deck the left arm sweeps across (rig armZone).
export const ARM_ZONE: { min: Vec3; max: Vec3 } = {
  min: { x: 19.4, y: 16.6, z: 25.3 },
  max: { x: 28.6, y: 20, z: 30.5 }
}

// Final blow and victory. Last stand (owner 2026-11-28: the final was only clicking): the head core opens and
// seals in a cycle (bolts on a sealed core are deflected), the arm sweep keeps crossing the back deck faster, and
// the free hand smashes wherever the player stands, telegraphed by a shrinking red circle.
export const FINAL_CORE_HITS = 6 // owner 2026-11-29: 6 hits, then the overload finale
export const CORE_OPEN_MS = 2400
export const CORE_SHUT_MS = 1600
export const FINAL_ARM_FACTOR = 0.7
export const SMASH_EVERY_MS = 3200
export const SMASH_DELAY_MS = 1100
export const SMASH_RADIUS_M = 2.2
// The smash only locks on once the player's height has held for STEADY_MS (within STEADY_EPS_M a frame), so a jump
// never sets its landing spot in mid-air: the scrap would land and lie there floating.
export const STEADY_MS = 150
export const STEADY_EPS_M = 0.02

// Overload finale (spec 2026-11-29-overload-finale-design.md): a ring of floating platforms around the freed head
// core; the core lances the player's platform, three relays beamed into it detonate it.
// y 17 = the back-deck top: from the deck you jump its 1 m railing straight onto platform 0 (Explorer check 11-29:
// at y 18 the running jump over the rail fell short into the gap).
export const RING_CENTER: Vec3 = { x: 24, y: 17, z: 23.2 }
// Owner 2026-11-30 (last round): one perfect circle of small round platforms whose overall size changes with every
// relay, from near the titan to really far; each ring is turned to its own angle so no two look alike. A running jump
// clears ~3.5 m but a 3.1 m gap failed from a slow start (Explorer), so the count follows the ring: gaps 2.2-2.7 m, and each ring is at most 6 m out from
// the last so the hop from the old platform (it stays until struck) onto the new ring is a jump too.
const PLATFORM_D = 4.5
export const RINGS: { r: number; n: number; off: number; size: number }[] = [
  { r: 12, n: 11, off: 0, size: PLATFORM_D },
  { r: 18, n: 16, off: 9, size: PLATFORM_D },
  { r: 23, n: 20, off: 4, size: PLATFORM_D }
]
export const MAX_PLATFORMS = 20 // the platform pool: the biggest ring; the rest of the pool is absent on smaller rings
// Top centre of platform i on ring `level`; on the first ring index 0 is +z, behind the back deck.
export function platformPos(i: number, level: number): Vec3 {
  const g = RINGS[level]
  const a = ((g.off + (i * 360) / g.n) * Math.PI) / 180
  return { x: RING_CENTER.x + g.r * Math.sin(a), y: RING_CENTER.y, z: RING_CENTER.z + g.r * Math.cos(a) }
}
export const PLATFORM_POS: Vec3[] = Array.from({ length: MAX_PLATFORMS }, (_, i) => platformPos(i, 0)) // first ring
// Fixed dock from the back-deck railing (z 30.75) to platform 0 on the far ring (inner edge z 35.2); slightly below
// the platforms so it does not z-fight where the nearer rings overlap it.
export const DOCK_POS: Vec3 = { x: 24, y: 17, z: 31.95 } // to platform 0 of the first ring (inner edge z 32.95)
export const DOCK_SIZE = { w: 4, d: 2.3 }
export const RESHAPE_MS = 2200 // relay fired -> the new ring is up
export const RESHAPE_STRIKE_MS = 2600 // relay fired -> the core strikes the platform the player fired it from
export const PLATFORM_DOWN_MS = 4000
export const MAX_PLATFORMS_DOWN = 3
export const OVERLOAD_GRACE_MS = 3700 // back-deck blast (1.2 s), then the platforms rise, before the first lance
export const LANCE_EVERY_MS = 2600
export const LANCE_TELEGRAPH_MS = 1500
export const LANCE_FAST_FACTOR = 0.75 // after the second relay
export const RELAY_CHARGE_MS = 1200 // shorter than the telegraph: land, charge, leap
export const RELAY_COUNT = 3
export const DETONATE_MS = 1200
// After a lance hit the platform drops away and the player falls ~17 m: the landing must not cost a second heart.
export const LANCE_HIT_GRACE_MS = 3000
export const COLLAPSE_MS = 4000
