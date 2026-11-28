import {
  Billboard,
  BillboardMode,
  engine,
  Entity,
  EasingFunction,
  GltfContainer,
  InputAction,
  Material,
  MeshRenderer,
  PointerEvents,
  PointerEventType,
  Transform,
  Tween
} from '@dcl/sdk/ecs'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { COLOR, paint, part, show } from './arena.ts'

// Spark, the arc drone (owner choice 2026-11-28, replaces the hand gauntlet nobody could see): it floats over the
// player's right shoulder (low, so it never covers the reticle), faces where the camera aims and fires a bolt from its lens toward the reticle on click.
// In first person the avatar is hidden, so the drone moves into the bottom-right of the view instead.
export const FIRE_COOLDOWN_MS = 250
const BOLT_MS = 120
const TRACER_MS = 180 // the beam left behind thins out over this
const FLASH_MS = 70 // muzzle star
const RING_MS = 240 // impact shockwave ring
const SHARD_MS = 280 // impact sparks flying out
const SHARDS = 7
const MISS_RANGE_M = 40

const LENS_M = 0.22 // lens ahead of the drone origin (drone_spark.glb)
const FOLLOW_MS = 160 // position smoothing time constant: floaty but never lags far behind
const RECOIL_M = 0.14

// Shot VFX (owner 2026-11-28: the bolt was plain): a white-hot bolt in a cyan sheath, a beam left behind that thins
// out, a star on the lens, and on a core hit a ring, flying sparks and a white flash. Glow kept <= 2 so the cyan
// survives the Explorer's bloom; all flashes are small and under 3 per second of screen area (fire rate 4/s, tiny).
export interface GauntletRefs {
  drone: Entity
  glow: Entity
  star: Entity[] // two crossed blades on the lens
  bolts: { core: Entity; sheath: Entity }[]
  tracers: Entity[]
  rings: Entity[]
  shards: Entity[][]
  flashes: Entity[]
}

let next = 0
let droneAt: Vector3 | null = null

export function buildGauntlet(): GauntletRefs {
  const drone = engine.addEntity()
  Transform.create(drone, { position: Vector3.create(24, -10, 0) })
  GltfContainer.create(drone, { src: 'assets/models/drone_spark.glb' })
  const glow = part(Vector3.create(0, 0, LENS_M), Vector3.create(0.12, 0.12, 0.05), COLOR.cyan, {
    shape: 'sphere',
    emissive: 2,
    parent: drone
  })
  const star = [45, -45].map((deg) => {
    const e = part(Vector3.create(0, 0, LENS_M + 0.04), Vector3.create(0.04, 0.5, 0.02), COLOR.white, {
      emissive: 2,
      parent: drone
    })
    Transform.getMutable(e).rotation = Quaternion.fromEulerDegrees(0, 0, deg)
    show(e, false)
    return e
  })
  const hidden = (e: Entity) => {
    show(e, false)
    return e
  }
  const N = 4
  const bolts = Array.from({ length: N }, () => ({
    core: hidden(part(Vector3.Zero(), Vector3.create(0.07, 0.07, 0.9), COLOR.white, { emissive: 2 })),
    sheath: hidden(part(Vector3.Zero(), Vector3.create(0.2, 0.2, 1.1), COLOR.cyan, { emissive: 1.6, alpha: 0.55 }))
  }))
  const tracers = Array.from({ length: N }, () =>
    hidden(part(Vector3.Zero(), Vector3.One(), COLOR.cyan, { emissive: 1.2, alpha: 0.5 }))
  )
  const rings = Array.from({ length: N }, () => {
    const e = engine.addEntity()
    Transform.create(e)
    MeshRenderer.setPlane(e)
    Material.setBasicMaterial(e, {
      texture: Material.Texture.Common({ src: 'images/impact_ring.png' }),
      alphaTexture: Material.Texture.Common({ src: 'images/impact_ring.png' }),
      alphaTest: 0.3,
      diffuseColor: Color4.White(),
      castShadows: false
    })
    Billboard.create(e, { billboardMode: BillboardMode.BM_ALL })
    return hidden(e)
  })
  const shards = Array.from({ length: N }, () =>
    Array.from({ length: SHARDS }, (_, k) =>
      hidden(part(Vector3.Zero(), Vector3.create(0.05, 0.05, 0.4), k % 2 ? COLOR.white : COLOR.cyan, { emissive: 2 }))
    )
  )
  const flashes = Array.from({ length: N }, () =>
    hidden(part(Vector3.Zero(), Vector3.One(), COLOR.white, { shape: 'sphere', emissive: 2, alpha: 0.8 }))
  )
  return { drone, glow, star, bolts, tracers, rings, shards, flashes }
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

// A box from `a` to `b`, `w` thick (its local z runs along the segment).
function stretch(e: Entity, a: Vector3, b: Vector3, w: number): Vector3 {
  const d = Vector3.subtract(b, a)
  const len = Math.max(0.01, Vector3.length(d))
  const t = Transform.getMutable(e)
  t.position = Vector3.lerp(a, b, 0.5)
  t.rotation = Quaternion.lookRotation(d)
  t.scale = Vector3.create(w, w, len)
  return t.scale
}

export function fireBolt(
  g: GauntletRefs,
  from: Vector3,
  to: Vector3,
  hit: boolean,
  later: (ms: number, fn: () => void) => void
): void {
  const i = next++ % g.bolts.length
  const dir = Vector3.normalize(Vector3.subtract(to, from))
  const aim = Quaternion.lookRotation(dir)

  // Muzzle: lens flashes white, a star pops on it, the drone kicks back.
  paint(g.glow, COLOR.white, 2)
  later(FLASH_MS, () => paint(g.glow, COLOR.cyan, 2))
  g.star.forEach((s) => {
    show(s, true)
    Tween.setScale(s, Vector3.create(0.04, 0.15, 0.02), Vector3.create(0.06, 0.8, 0.02), FLASH_MS, EasingFunction.EF_EASEOUTQUAD)
  })
  later(FLASH_MS, () => g.star.forEach((s) => show(s, false)))
  if (droneAt) droneAt = Vector3.add(droneAt, Vector3.scale(dir, -RECOIL_M))

  // Bolt: white core in a cyan sheath, both pointing along the shot.
  const { core, sheath } = g.bolts[i]
  for (const e of [core, sheath]) {
    Transform.getMutable(e).rotation = aim
    show(e, true)
    Tween.setMove(e, from, to, BOLT_MS, EasingFunction.EF_LINEAR)
  }

  // Tracer: the whole path lights at once, then thins to nothing.
  const tracer = g.tracers[i]
  const sc = stretch(tracer, from, to, 0.09)
  show(tracer, true)
  Tween.setScale(tracer, sc, Vector3.create(0, 0, sc.z), TRACER_MS, EasingFunction.EF_EASEOUTQUAD)
  later(TRACER_MS, () => show(tracer, false))

  later(BOLT_MS, () => {
    show(core, false)
    show(sheath, false)
    if (!hit) return
    // Impact: white flash, a shockwave ring facing the camera, sparks thrown back toward the shooter's side.
    const flash = g.flashes[i]
    Transform.getMutable(flash).position = to
    show(flash, true)
    Tween.setScale(flash, Vector3.create(0.9, 0.9, 0.9), Vector3.create(0.1, 0.1, 0.1), 140, EasingFunction.EF_EASEINQUAD)
    later(140, () => show(flash, false))
    const ring = g.rings[i]
    Transform.getMutable(ring).position = Vector3.subtract(to, Vector3.scale(dir, 0.3))
    show(ring, true)
    Tween.setScale(ring, Vector3.create(0.3, 0.3, 0.3), Vector3.create(2.6, 2.6, 2.6), RING_MS, EasingFunction.EF_EASEOUTQUAD)
    later(RING_MS, () => show(ring, false))
    g.shards[i].forEach((sh, k) => {
      // Spread over a cone opening back toward the shooter, so the sparks fly at the camera, not into the boss.
      const a = (k / SHARDS) * Math.PI * 2 + Math.random() * 0.6
      const side = Vector3.normalize(Vector3.cross(dir, Vector3.Up()))
      const up = Vector3.cross(side, dir)
      const out = Vector3.normalize(
        Vector3.add(Vector3.scale(dir, -0.8), Vector3.add(Vector3.scale(side, Math.cos(a)), Vector3.scale(up, Math.sin(a))))
      )
      const end = Vector3.add(to, Vector3.scale(out, 1.2 + Math.random() * 0.8))
      const t = Transform.getMutable(sh)
      t.rotation = Quaternion.lookRotation(out)
      t.scale = Vector3.create(0.05, 0.05, 0.4)
      show(sh, true)
      Tween.setMove(sh, to, end, SHARD_MS, EasingFunction.EF_EASEOUTQUAD)
    })
    later(SHARD_MS, () => g.shards[i].forEach((sh) => show(sh, false)))
  })
}
