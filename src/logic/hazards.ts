import type { Vec3 } from './types.ts'
import { GROUND_Y, GROUNDED_EPS_M } from './constants.ts'

export function dist2d(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.z - b.z)
}

export function isGrounded(p: Vec3): boolean {
  return p.y < GROUND_Y + GROUNDED_EPS_M
}

export function inBox(p: Vec3, box: { min: Vec3; max: Vec3 }): boolean {
  return (
    p.x >= box.min.x && p.x <= box.max.x && p.y >= box.min.y && p.y <= box.max.y && p.z >= box.min.z && p.z <= box.max.z
  )
}
