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
export const SPAWN_POS: Vec3 = { x: 24, y: 1, z: 4 }
// foot and shoulder are placeholders until Tasks 8 and 11 fix the boss model
export const CHECKPOINT_POS: Record<CheckpointId, Vec3> = {
  arena: { x: 24, y: 0.2, z: 10 },
  foot: { x: 24, y: 0.2, z: 18 },
  shoulder: { x: 26, y: 12, z: 26 }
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
export const SHIELD_DOWN_MS = 6000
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

// Transform and phase 2 climb. Positions are placeholders until Task 11 fixes the boss model.
export const TRANSFORM_AT_HP = 2
export const TRANSFORM_MS = 6000
export const FOOT_SAFE_POS: Vec3 = { x: 24, y: 0, z: 18 }
export const FOOT_SAFE_RADIUS_M = 3
export const VENT_PLATE_POS: Vec3[] = [
  { x: 22, y: 14, z: 30 },
  { x: 26, y: 14, z: 30 }
]
export const VENT_PLATE_RANGE_M = 1.5
export const VENT_CHARGE_MS = 1500
export const STEAM_ON_MS = 2000
export const STEAM_OFF_MS = 3000
export const STEAM_ZONES: { min: Vec3; max: Vec3 }[] = [
  { min: { x: 21, y: 13, z: 29 }, max: { x: 23, y: 16, z: 31 } },
  { min: { x: 25, y: 13, z: 29 }, max: { x: 27, y: 16, z: 31 } }
]
export const ARM_PERIOD_MS = 8000
export const ARM_TELEGRAPH_MS = 1500
export const ARM_SWEEP_MS = 1200
export const ARM_ZONE: { min: Vec3; max: Vec3 } = { min: { x: 22, y: 10, z: 22 }, max: { x: 30, y: 14, z: 28 } }

// Final blow and victory
export const COLLAPSE_MS = 4000
