import type { Vec3 } from './types.ts'
import {
  ARENA_CENTER,
  GROUND_Y,
  GROUNDED_EPS_M,
  RAIN_RADIUS_M,
  RING_HIT_BAND_M,
  SLAM_MAX_Y_M,
  SLAM_RADIUS_M
} from './constants.ts'

export function ringHits(p: Vec3, radius: number): boolean {
  return Math.abs(dist2d(p, ARENA_CENTER) - radius) < RING_HIT_BAND_M && isGrounded(p)
}

export function slamHits(p: Vec3, at: Vec3): boolean {
  return dist2d(p, at) <= SLAM_RADIUS_M && p.y < GROUND_Y + SLAM_MAX_Y_M
}

// Falling debris: same floor-only rule as the slam (standing on the boss is out of reach).
export function rainHits(p: Vec3, at: Vec3): boolean {
  return dist2d(p, at) <= RAIN_RADIUS_M && p.y < GROUND_Y + SLAM_MAX_Y_M
}

export function dist2d(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

export function dist3d(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

export function isGrounded(p: Vec3): boolean {
  return p.y < GROUND_Y + GROUNDED_EPS_M
}

export function inBox(p: Vec3, box: { min: Vec3; max: Vec3 }): boolean {
  return (
    p.x >= box.min.x && p.x <= box.max.x && p.y >= box.min.y && p.y <= box.max.y && p.z >= box.min.z && p.z <= box.max.z
  )
}
