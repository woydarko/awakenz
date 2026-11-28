import type { Vec3 } from './types.ts'

// Aim assist (owner 2026-11-28: in third person you cannot aim high enough). The explorer clamps the camera pitch:
// measured ~54 degrees up in third person, ~84 in first person, ~4 in drone view, and the scene cannot tell drone
// view from third person (both report CT_THIRD_PERSON). So a shot counts on the open core when it faces it within
// ASSIST_YAW_DEG left/right and either hits its height within ASSIST_PITCH_DEG or points level-or-up at a core
// above the aim (the clamp, not the player, decides how high the reticle can go). Aiming down at a higher core misses.
export const ASSIST_YAW_DEG = 12
export const ASSIST_PITCH_DEG = 10
export const LEVEL_DEG = -5 // "level or up": the camera pitch must be at least this

const deg = (r: number) => (r * 180) / Math.PI

// `fwd`: the camera's forward unit vector; `toTarget`: camera -> core.
export function aimAssisted(fwd: Vec3, toTarget: Vec3): boolean {
  const yawErr = Math.abs(((deg(Math.atan2(fwd.x, fwd.z) - Math.atan2(toTarget.x, toTarget.z)) + 540) % 360) - 180)
  if (yawErr > ASSIST_YAW_DEG) return false
  const camPitch = deg(Math.asin(Math.max(-1, Math.min(1, fwd.y))))
  const want = deg(Math.atan2(toTarget.y, Math.hypot(toTarget.x, toTarget.z)))
  return Math.abs(want - camPitch) <= ASSIST_PITCH_DEG || (camPitch >= LEVEL_DEG && want > camPitch)
}
