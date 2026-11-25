import { Entity, Transform } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import type { Vec3 } from '../logic/types.ts'
import { ARENA_CENTER, SLAM_RADIUS_M, STEAM_ZONES } from '../logic/constants.ts'
import { COLOR, part, show } from './arena.ts'

const RING_SEGMENTS = 36

export interface EffectRefs {
  ring: Entity[]
  slam: Entity
  steam: Entity[]
}

export function buildEffects(): EffectRefs {
  const ring = Array.from({ length: RING_SEGMENTS }, () => {
    const e = part(Vector3.create(ARENA_CENTER.x, 0.15, ARENA_CENTER.z), Vector3.One(), COLOR.red, { emissive: 2 })
    show(e, false)
    return e
  })
  const d = SLAM_RADIUS_M * 2
  const slam = part(Vector3.Zero(), Vector3.create(d, 0.04, d), COLOR.red, {
    shape: 'cylinder',
    emissive: 1,
    alpha: 0.6
  })
  show(slam, false)
  const steam = STEAM_ZONES.map((z) => {
    const e = part(
      Vector3.create((z.min.x + z.max.x) / 2, (z.min.y + z.max.y) / 2, (z.min.z + z.max.z) / 2),
      Vector3.create(z.max.x - z.min.x, z.max.y - z.min.y, z.max.z - z.min.z),
      COLOR.white,
      { alpha: 0.35 }
    )
    show(e, false)
    return e
  })
  return { ring, slam, steam }
}

// Shockwave as a circle of segments; the hit band is its edge, so a filled disc would mislead.
let ringShown = false
export function setRing(fx: EffectRefs, radius: number | null): void {
  const visible = radius !== null && radius > 0.2
  if (!visible && !ringShown) return
  const toggle = visible !== ringShown
  ringShown = visible
  fx.ring.forEach((e, i) => {
    if (toggle) show(e, visible)
    if (!visible) return
    const a = (i / RING_SEGMENTS) * Math.PI * 2
    const t = Transform.getMutable(e)
    t.position = Vector3.create(ARENA_CENTER.x + radius * Math.sin(a), 0.15, ARENA_CENTER.z + radius * Math.cos(a))
    t.rotation = Quaternion.fromEulerDegrees(0, (a * 180) / Math.PI, 0)
    t.scale = Vector3.create(Math.max(0.3, (2 * Math.PI * radius) / RING_SEGMENTS), 0.3, 0.3)
  })
}

export function setSlam(fx: EffectRefs, at: Vec3 | null): void {
  show(fx.slam, at !== null)
  if (at) Transform.getMutable(fx.slam).position = Vector3.create(at.x, 0.06, at.z)
}

export function setSteam(fx: EffectRefs, on: boolean[]): void {
  fx.steam.forEach((e, i) => show(e, on[i]))
}
