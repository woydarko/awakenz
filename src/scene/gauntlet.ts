import {
  AvatarAnchorPointType,
  AvatarAttach,
  engine,
  Entity,
  EasingFunction,
  InputAction,
  PointerEvents,
  PointerEventType,
  Transform,
  Tween
} from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { COLOR, paint, part, show } from './arena.ts'

// Arc gauntlet (owner choice 2026-11-28): a glowing gauntlet on the right hand; a click fires a bolt toward the reticle.
export const FIRE_COOLDOWN_MS = 250
const BOLT_MS = 140
const SPARK_MS = 220
const MISS_RANGE_M = 40

export interface GauntletRefs {
  glow: Entity
  bolts: Entity[]
  sparks: Entity[]
}

let next = 0

export function buildGauntlet(): GauntletRefs {
  const anchor = engine.addEntity()
  AvatarAttach.create(anchor, { anchorPointId: AvatarAnchorPointType.AAPT_RIGHT_HAND })
  // shortcut: primitive gauntlet (cuff + glowing knuckle plate), swap for a Blender GLB if time allows.
  part(Vector3.create(0, -0.02, 0.02), Vector3.create(0.11, 0.16, 0.11), COLOR.metal, {
    shape: 'cylinder',
    parent: anchor
  })
  const glow = part(Vector3.create(0, -0.1, 0.05), Vector3.create(0.09, 0.05, 0.09), COLOR.cyan, {
    shape: 'sphere',
    emissive: 2,
    parent: anchor
  })
  const pool = (scale: number, emissive: number) =>
    Array.from({ length: 4 }, () => {
      const e = part(Vector3.Zero(), Vector3.create(scale, scale, scale), COLOR.cyan, { shape: 'sphere', emissive })
      show(e, false)
      return e
    })
  return { glow, bolts: pool(0.25, 6), sparks: pool(0.2, 8) }
}

// Shooting needs PointerEvents on the target so the click reports a hit point and entity.
export function makeShootable(e: Entity): void {
  PointerEvents.createOrReplace(e, {
    pointerEvents: [
      {
        eventType: PointerEventType.PET_DOWN,
        eventInfo: { button: InputAction.IA_POINTER, hoverText: 'Fire', maxDistance: 60, showFeedback: true }
      }
    ]
  })
}

// Where a miss goes: straight out of the camera.
export function missPoint(): Vector3 {
  const cam = Transform.get(engine.CameraEntity)
  return Vector3.add(cam.position, Vector3.scale(Vector3.rotate(Vector3.Forward(), cam.rotation), MISS_RANGE_M))
}

// The bolt leaves from beside the player's right shoulder (the hand's world position is not readable).
export function muzzle(player: Vector3): Vector3 {
  const yaw = Transform.get(engine.CameraEntity).rotation
  const right = Vector3.rotate(Vector3.Right(), yaw)
  return Vector3.add(Vector3.add(player, Vector3.create(0, 1.3, 0)), Vector3.scale(right, 0.35))
}

export function fireBolt(
  g: GauntletRefs,
  from: Vector3,
  to: Vector3,
  hit: boolean,
  later: (ms: number, fn: () => void) => void
): void {
  const i = next++ % g.bolts.length
  const bolt = g.bolts[i]
  show(bolt, true)
  Tween.setMove(bolt, from, to, BOLT_MS, EasingFunction.EF_LINEAR)
  paint(g.glow, COLOR.white, 8)
  later(80, () => paint(g.glow, COLOR.cyan, 2))
  later(BOLT_MS, () => {
    show(bolt, false)
    if (!hit) return
    const spark = g.sparks[i]
    const t = Transform.getMutable(spark)
    t.position = to
    t.rotation = Quaternion.Identity()
    show(spark, true)
    Tween.setScale(
      spark,
      Vector3.create(0.2, 0.2, 0.2),
      Vector3.create(1.4, 1.4, 1.4),
      SPARK_MS,
      EasingFunction.EF_EASEOUTQUAD
    )
    later(SPARK_MS, () => show(spark, false))
  })
}
