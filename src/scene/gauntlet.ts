import {
  engine,
  Entity,
  EasingFunction,
  GltfContainer,
  InputAction,
  PointerEvents,
  PointerEventType,
  Transform,
  Tween
} from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { COLOR, paint, part, show } from './arena.ts'

// Spark, the arc drone (owner choice 2026-11-28, replaces the hand gauntlet nobody could see): it floats over the
// player's right shoulder (low, so it never covers the reticle), faces where the camera aims and fires a bolt from its lens toward the reticle on click.
// In first person the avatar is hidden, so the drone moves into the bottom-right of the view instead.
export const FIRE_COOLDOWN_MS = 250
const BOLT_MS = 140
const SPARK_MS = 220
const MISS_RANGE_M = 40

const LENS_M = 0.22 // lens ahead of the drone origin (drone_spark.glb)
const FOLLOW_MS = 160 // position smoothing time constant: floaty but never lags far behind
const RECOIL_M = 0.14

export interface GauntletRefs {
  drone: Entity
  glow: Entity
  bolts: Entity[]
  sparks: Entity[]
}

let next = 0
let droneAt: Vector3 | null = null

export function buildGauntlet(): GauntletRefs {
  const drone = engine.addEntity()
  Transform.create(drone, { position: Vector3.create(24, -10, 0) })
  GltfContainer.create(drone, { src: 'assets/models/drone_spark.glb' })
  // Muzzle flash on the lens: flashes white on every shot.
  const glow = part(Vector3.create(0, 0, LENS_M), Vector3.create(0.12, 0.12, 0.05), COLOR.cyan, {
    shape: 'sphere',
    emissive: 2,
    parent: drone
  })
  const pool = (scale: number, emissive: number) =>
    Array.from({ length: 4 }, () => {
      const e = part(Vector3.Zero(), Vector3.create(scale, scale, scale), COLOR.cyan, { shape: 'sphere', emissive })
      show(e, false)
      return e
    })
  return { drone, glow, bolts: pool(0.25, 6), sparks: pool(0.2, 8) }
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

// Every frame: ease the drone toward its slot beside the player (or in the first-person view) and face the aim.
export function updateDrone(g: GauntletRefs, player: Vector3, dtMs: number, nowMs: number): void {
  const cam = Transform.get(engine.CameraEntity)
  const fwd = Vector3.rotate(Vector3.Forward(), cam.rotation)
  const right = Vector3.normalize(Vector3.create(fwd.z, 0, -fwd.x))
  const bob = Vector3.create(0, 0.06 * Math.sin(nowMs / 450), 0)
  // shortcut: first person = camera within 0.8 m of the avatar's head; no camera-mode read needed for this.
  const firstPerson = Vector3.distance(cam.position, Vector3.add(player, Vector3.create(0, 1.6, 0))) < 0.8
  const slot = firstPerson
    ? Vector3.add(cam.position, Vector3.add(Vector3.add(Vector3.scale(fwd, 0.9), Vector3.scale(right, 0.42)), Vector3.create(0, -0.3, 0)))
    : Vector3.add(player, Vector3.add(Vector3.scale(right, 1.0), Vector3.create(0, 1.5, 0)))
  const target = Vector3.add(slot, bob)
  const k = droneAt && Vector3.distance(droneAt, target) < 6 ? 1 - Math.exp(-dtMs / FOLLOW_MS) : 1
  droneAt = Vector3.lerp(droneAt ?? target, target, k)
  const t = Transform.getMutable(g.drone)
  t.position = droneAt
  t.rotation = cam.rotation
}

// The bolt leaves the drone's lens.
export function muzzle(g: GauntletRefs): Vector3 {
  const t = Transform.get(g.drone)
  return Vector3.add(t.position, Vector3.rotate(Vector3.create(0, 0, LENS_M), t.rotation))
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
  // Recoil: kick the drone back along the shot; updateDrone eases it home.
  if (droneAt) droneAt = Vector3.add(droneAt, Vector3.scale(Vector3.normalize(Vector3.subtract(from, to)), RECOIL_M))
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
