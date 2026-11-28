import type { Vec3 } from './types.ts'
import {
  ARENA_CENTER,
  GROUND_Y,
  GROUNDED_EPS_M,
  RAIN_RADIUS_M,
  RING_HIT_BAND_M,
  SLAM_MAX_Y_M,
  SLAM_RADIUS_M,
  WALL_HEIGHT_M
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

// Bearing of p around the arena centre in degrees, 0 = toward -z (the gate), 90 = +x.
export function bearing(p: Vec3): number {
  return (Math.atan2(p.x - ARENA_CENTER.x, -(p.z - ARENA_CENTER.z)) * 180) / Math.PI
}

// Energy wall: the ring band, too tall to jump, except inside the gap (gapDeg wide, centred on gapAt).
export function wallHits(p: Vec3, radius: number, gapAt: number, gapDeg: number): boolean {
  if (Math.abs(dist2d(p, ARENA_CENTER) - radius) >= RING_HIT_BAND_M || p.y >= GROUND_Y + WALL_HEIGHT_M) return false
  const off = Math.abs(((bearing(p) - gapAt + 540) % 360) - 180)
  return off > gapDeg / 2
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
