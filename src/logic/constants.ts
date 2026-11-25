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
export const ARENA_RADIUS_M = 18
// F-01 controls card: shown from load until the player enters the arena or this time passes, once per session.
export const CONTROLS_CARD_MS = 15000
export const SPAWN_POS: Vec3 = { x: 24, y: 1, z: 4 }
// Matches the boss colliders in src/scene/boss.ts (standing: torso top y 13, x 20.5..27.5, z 22..26).
// Arena checkpoint sits left of the gate, outside every pylon's PYLON_RANGE_M (playtest finding 5).
export const CHECKPOINT_POS: Record<CheckpointId, Vec3> = {
  arena: { x: 19.5, y: 0.2, z: 9 },
  foot: { x: 24, y: 0.2, z: 16.5 },
  // On the bridge, west of ARM_ZONE (x >= 20.5): a respawn must not land in the arm sweep.
  shoulder: { x: 19.6, y: 13.2, z: 24 }
}

// Intro and phase 1
export const INTRO_MS = 3000
export const FIRST_ATTACK_DELAY_MS = 2000
export const PYLON_RING_RADIUS_M = 14
// 3 pylons 120 degrees apart; pylon 0 faces the spawn side (-z)
export const PYLON_POS: Vec3[] = [0, 1, 2].map((i) => {
  const a = (i * 2 * Math.PI) / 3
  return {
    x: ARENA_CENTER.x + PYLON_RING_RADIUS_M * Math.sin(a),
    y: 0,
    z: ARENA_CENTER.z - PYLON_RING_RADIUS_M * Math.cos(a)
  }
})
export const PYLON_RANGE_M = 3
export const PYLON_CHARGE_MS: Record<1 | 2, number> = { 1: 2000, 2: 2500 }
// 9 s (was 6): the chest core faces -z, so the last pylon can be behind the boss (playtest finding 4).
export const SHIELD_DOWN_MS = 9000
export const DRAIN_DELAY_MS = 1500

// Phase 1 attacks and assist
export const ATTACK_INTERVAL_MS: Record<1 | 2, number> = { 1: 4000, 2: 2800 }
export const RING_TELEGRAPH_MS = 1000
export const RING_SPEED_MPS = 6
export const RING_HIT_BAND_M = 0.7
export const SLAM_DELAY_MS = 1200
export const SLAM_RADIUS_M = 3
export const ASSIST_DEATHS = 2
export const ASSIST_FACTOR = 1.25

// Transform and phase 2 climb. Positions match the boss colliders and model anchors (Task 11, model scale 13/11.7).
export const TRANSFORM_AT_HP = 2
export const TRANSFORM_MS = 6000
export const FOOT_SAFE_POS: Vec3 = { x: 24, y: 0, z: 18 }
export const FOOT_SAFE_RADIUS_M = 3
// Plates sit above the model's back vent housings (x 24 -+ 1.28 after the 1.11x model scale).
export const VENT_PLATE_POS: Vec3[] = [
  { x: 22.7, y: 13, z: 27.2 },
  { x: 25.3, y: 13, z: 27.2 }
]
export const VENT_CHARGE_MS = 1500
export const STEAM_ON_MS = 2000
export const STEAM_OFF_MS = 3000
// Warning before each burst; a burst costs at most one heart. A vent charges only while standing in its steam zone (= its plate).
export const STEAM_TELEGRAPH_MS = 700
export const STEAM_ZONES: { min: Vec3; max: Vec3 }[] = [
  { min: { x: 21.7, y: 12.5, z: 26.2 }, max: { x: 23.7, y: 16, z: 28.2 } },
  { min: { x: 24.3, y: 12.5, z: 26.2 }, max: { x: 26.3, y: 16, z: 28.2 } }
]
// Torso top, bridge and vent plates; entering it sets the shoulder checkpoint (helix step 18 at x 18 stays outside).
export const SHOULDER_ZONE: { min: Vec3; max: Vec3 } = {
  min: { x: 19, y: 12.4, z: 21.5 },
  max: { x: 29, y: 17, z: 28.5 }
}
export const ARM_PERIOD_MS = 8000
export const ARM_TELEGRAPH_MS = 1500
export const ARM_SWEEP_MS = 1200
export const ARM_ZONE: { min: Vec3; max: Vec3 } = { min: { x: 20.5, y: 12.5, z: 21.5 }, max: { x: 28, y: 15.5, z: 26 } }

// Final blow and victory
export const COLLAPSE_MS = 4000
