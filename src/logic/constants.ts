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
