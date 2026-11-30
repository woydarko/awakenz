import {
  EasingFunction,
  engine,
  Entity,
  ParticleSystem,
  PBParticleSystem_BlendMode,
  PBParticleSystem_SimulationSpace,
  Transform,
  Tween,
  VisibilityComponent
} from '@dcl/sdk/ecs'
import { Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { DOCK_POS, DOCK_SIZE, PLATFORM_POS, RINGS } from '../logic/constants.ts'
import type { Vec3 } from '../logic/types.ts'
import { COLOR, paint, part, show } from './arena.ts'

// Overload finale visuals (spec 2026-11-29-overload-finale-design.md). Visual only: which platform is up, where the
// relay is and what the lance hits are decided in src/logic.

export interface OverloadRefs {
  plats: Entity[] // root per platform at its top surface; slab (with collider), cyan edges and thruster glow ride on it
  relayCol: Entity // tall cyan column over the lit relay
  relayRing: Entity // cyan disc on the relay that closes as it charges
  aims: Entity[] // thin red line from the core to a locked platform, per lance slot
  rings: Entity[] // red ring closing on a locked platform, per lance slot
  lances: Entity[] // the strike itself, per lance slot
  beams: Entity[] // cyan relay beams into the core
  cores: Entity[] // white-hot inner core of each relay beam
  dock: Entity // fixed bridge from the back-deck railing to platform 0 (never lanced)
  flash: Entity // white sphere of the detonation
  blast: Entity // particle explosion of the detonation
}

const DOWN_Y = -8 // platforms wait (and fall) below the arena floor, colliders and all
const V = (p: Vec3) => Vector3.create(p.x, p.y, p.z)
const tree = (e: Entity, visible: boolean) =>
  VisibilityComponent.createOrReplace(e, { visible, propagateToChildren: true })

// A floating slab of w x d at top surface p, turned yawDeg about +y: metal top with a collider, cyan edges, glow below.
function slab(p: Vec3, w: number, d: number, yawDeg: number): Entity {
  const root = engine.addEntity()
  Transform.create(root, { position: Vector3.create(p.x, DOWN_Y, p.z), rotation: Quaternion.fromEulerDegrees(0, yawDeg, 0) })
  part(Vector3.create(0, -0.3, 0), Vector3.create(w, 0.6, d), COLOR.metal, { collider: true, parent: root })
  for (const s of [-1, 1]) {
    part(Vector3.create(0, 0.02, s * (d / 2 - 0.1)), Vector3.create(w, 0.08, 0.18), COLOR.cyan, { emissive: 2, parent: root })
    part(Vector3.create(s * (w / 2 - 0.1), 0.02, 0), Vector3.create(0.18, 0.08, d), COLOR.cyan, { emissive: 2, parent: root })
  }
  part(Vector3.create(0, -0.65, 0), Vector3.create(Math.min(w, d) * 0.5, 0.06, Math.min(w, d) * 0.5), COLOR.cyan, {
    shape: 'cylinder',
    emissive: 3,
    alpha: 0.7,
    parent: root
  })
  tree(root, false)
  return root
}

// A round floating platform of diameter d at top surface p: metal disc with a collider, a cyan rim, glow below.
function disc(p: Vec3, d: number): Entity {
  const root = engine.addEntity()
  Transform.create(root, { position: Vector3.create(p.x, DOWN_Y, p.z) })
  part(Vector3.create(0, -0.3, 0), Vector3.create(d, 0.6, d), COLOR.metal, { shape: 'cylinder', collider: true, parent: root })
  part(Vector3.create(0, -0.25, 0), Vector3.create(d + 0.3, 0.42, d + 0.3), COLOR.cyan, {
    shape: 'cylinder',
    emissive: 2,
    parent: root
  })
  part(Vector3.create(0, -0.65, 0), Vector3.create(d * 0.5, 0.06, d * 0.5), COLOR.cyan, {
    shape: 'cylinder',
    emissive: 3,
    alpha: 0.7,
    parent: root
  })
  tree(root, false)
  return root
}

export function buildOverload(): OverloadRefs {
  const plats = PLATFORM_POS.map((p) => disc(p, RINGS[0].size))
  const dock = slab(DOCK_POS, DOCK_SIZE.w, DOCK_SIZE.d, 0)
  const relayCol = part(Vector3.Zero(), Vector3.create(1.6, 40, 1.6), COLOR.guide, {
    shape: 'cylinder',
    emissive: 1.2,
    alpha: 0.3
  })
  const relayRing = part(Vector3.Zero(), Vector3.create(4, 0.04, 4), COLOR.guide, {
    shape: 'cylinder',
    emissive: 2,
    alpha: 0.6
  })
  const aims = [0, 1].map(() =>
    part(Vector3.Zero(), Vector3.One(), COLOR.red, { shape: 'cylinder', emissive: 2, alpha: 0.8 })
  )
  const rings = [0, 1].map(() =>
    part(Vector3.Zero(), Vector3.One(), COLOR.red, { shape: 'cylinder', emissive: 1.5, alpha: 0.55 })
  )
  const lances = [0, 1].map(() =>
    part(Vector3.Zero(), Vector3.One(), COLOR.white, { shape: 'cylinder', emissive: 6, alpha: 0.95 })
  )
  const beams = [0, 1, 2].map(() =>
    part(Vector3.Zero(), Vector3.One(), COLOR.cyan, { shape: 'cylinder', emissive: 5, alpha: 0.85 })
  )
  const cores = [0, 1, 2].map(() =>
    part(Vector3.Zero(), Vector3.One(), COLOR.white, { shape: 'cylinder', emissive: 8 })
  )
  // alpha 0.35: at 0.7 the flash read as a solid white dome over the titan (Explorer check 11-29).
  const flash = part(Vector3.Zero(), Vector3.One(), COLOR.white, { shape: 'sphere', emissive: 4, alpha: 0.35 })
  for (const e of [relayCol, relayRing, ...aims, ...rings, ...lances, ...beams, ...cores, flash]) show(e, false)
  const blast = engine.addEntity()
  Transform.create(blast, { position: Vector3.create(24, DOWN_Y, 24) })
  // Budget: the 8th emitter; 760 + 200 = 960 <= 1000 live particles.
  ParticleSystem.create(blast, {
    active: false,
    rate: 1500,
    maxParticles: 200,
    lifetime: 1.4,
    gravity: 0.3,
    initialSize: { start: 0.6, end: 1.6 },
    sizeOverTime: { start: 1, end: 0.2 },
    initialVelocitySpeed: { start: 8, end: 18 },
    initialColor: { start: Color4.create(1, 1, 1, 1), end: Color4.create(1, 0.55, 0.15, 1) },
    colorOverTime: { start: Color4.create(1, 1, 1, 1), end: Color4.create(1, 0.3, 0.1, 0) },
    texture: { src: 'images/puff.png' },
    blendMode: PBParticleSystem_BlendMode.PSB_ADD,
    shape: ParticleSystem.Shape.Sphere({ radius: 1.5 }),
    simulationSpace: PBParticleSystem_SimulationSpace.PSS_WORLD
  })
  return { plats, relayCol, relayRing, aims, rings, lances, beams, cores, dock, flash, blast }
}

// A cylinder of width w stretched from a to b.
function between(e: Entity, a: Vec3, b: Vec3, w: number): void {
  const d = Vector3.subtract(V(b), V(a))
  const t = Transform.getMutable(e)
  t.position = Vector3.lerp(V(a), V(b), 0.5)
  t.scale = Vector3.create(w, Vector3.length(d), w)
  t.rotation = Quaternion.fromToRotation(Vector3.Up(), Vector3.normalize(d))
}

function moveRoot(e: Entity, y: number, ms: number, ease: EasingFunction): void {
  const from = Transform.get(e).position
  Tween.setMove(e, from, Vector3.create(from.x, y, from.z), ms, ease)
}

// Overload start: every platform rises out of the floor, staggered around the ring.
export function raisePlatforms(o: OverloadRefs, later: (ms: number, fn: () => void) => void, count: number): void {
  ;[o.dock, ...o.plats.slice(0, count)].forEach((e, i) =>
    later(i * 70, () => {
      tree(e, true)
      moveRoot(e, i === 0 ? DOCK_POS.y : PLATFORM_POS[i - 1].y, 1500, EasingFunction.EF_EASEOUTBACK)
    })
  )
}

// Coming back up on the current ring: `at` is its spot there, `scale` its size relative to the first ring's.
export function setPlatform(o: OverloadRefs, i: number, up: boolean, at?: Vec3, scale = 1): void {
  if (up) {
    tree(o.plats[i], true) // pool platforms beyond the first ring start hidden
    const t = Transform.getMutable(o.plats[i])
    if (at) t.position = Vector3.create(at.x, t.position.y, at.z)
    t.scale = Vector3.create(scale, 1, scale)
    moveRoot(o.plats[i], PLATFORM_POS[i].y, 600, EasingFunction.EF_EASEOUTBACK)
  }
  else moveRoot(o.plats[i], DOWN_Y, 500, EasingFunction.EF_EASEINQUAD)
}

// Lit relay at platform i (null hides it); the ring closes from 4 m to 0.8 m as charge01 goes 0 -> 1.
let relayAt: number | null = null
export function setRelay(o: OverloadRefs, i: number | null, charge01: number, at?: Vec3): void {
  if (i !== relayAt) {
    show(o.relayCol, i !== null)
    show(o.relayRing, i !== null)
    relayAt = i
  }
  if (i === null) return
  // The column hides while charging: standing inside it washed the whole view out (Explorer check 11-30).
  show(o.relayCol, charge01 <= 0)
  const p = at ?? PLATFORM_POS[i]
  Transform.getMutable(o.relayCol).position = Vector3.create(p.x, p.y + 20, p.z)
  const d = 4 - 3.2 * Math.min(1, charge01)
  const r = Transform.getMutable(o.relayRing)
  r.position = Vector3.create(p.x, p.y + 0.06, p.z)
  r.scale = Vector3.create(d, 0.04, d)
  // The column and ring flare up as the charge builds (called in 10 steps from sync).
  const c = Math.min(1, charge01)
  paint(o.relayCol, COLOR.guide, 1.5 + 4 * c, 0.35 + 0.3 * c)
  paint(o.relayRing, COLOR.guide, 2 + 6 * c, 0.6 + 0.3 * c)
}

// Lock-on for lance slot 0/1: aim line from the core and a red ring closing on the platform over ms (from null hides).
export function setLanceAim(o: OverloadRefs, slot: number, from: Vec3 | null, to: Vec3, ms: number): void {
  show(o.aims[slot], from !== null)
  show(o.rings[slot], from !== null)
  if (!from) return
  between(o.aims[slot], from, to, 0.08)
  Transform.getMutable(o.rings[slot]).position = Vector3.create(to.x, to.y + 0.08, to.z)
  Tween.setScale(
    o.rings[slot],
    Vector3.create(6, 0.04, 6),
    Vector3.create(1.2, 0.04, 1.2),
    ms,
    EasingFunction.EF_LINEAR
  )
}

// The strike: a white-hot lance from the core to the platform for a moment.
export function strikeLance(
  o: OverloadRefs,
  slot: number,
  from: Vec3,
  to: Vec3,
  later: (ms: number, fn: () => void) => void
): void {
  setLanceAim(o, slot, null, to, 0)
  between(o.lances[slot], from, to, 0.9)
  show(o.lances[slot], true)
  later(250, () => show(o.lances[slot], false))
}

// Relay beam k from a relay platform into the core, held for ms.
export function fireBeam(
  o: OverloadRefs,
  k: number,
  from: Vec3,
  to: Vec3,
  ms: number,
  later: (ms: number, fn: () => void) => void
): void {
  between(o.beams[k], from, to, 1.2)
  between(o.cores[k], from, to, 0.35)
  show(o.beams[k], true)
  show(o.cores[k], true)
  later(ms, () => {
    show(o.beams[k], false)
    show(o.cores[k], false)
  })
}

// A relay beam landing on the core: a quick white bloom and a spray of sparks.
export function coreBurst(o: OverloadRefs, at: Vec3, later: (ms: number, fn: () => void) => void): void {
  Transform.getMutable(o.flash).position = V(at)
  show(o.flash, true)
  Tween.setScale(o.flash, Vector3.create(1, 1, 1), Vector3.create(7, 7, 7), 300, EasingFunction.EF_EASEOUTQUAD)
  later(300, () => show(o.flash, false))
  Transform.getMutable(o.blast).position = V(at)
  ParticleSystem.getMutable(o.blast).active = true
  later(90, () => (ParticleSystem.getMutable(o.blast).active = false))
}

// Detonation: a white sphere blooms over the arena while the particle blast bursts out of the core.
export function flashBlast(o: OverloadRefs, at: Vec3, later: (ms: number, fn: () => void) => void): void {
  Transform.getMutable(o.flash).position = V(at)
  show(o.flash, true)
  Tween.setScale(o.flash, Vector3.create(1, 1, 1), Vector3.create(26, 26, 26), 700, EasingFunction.EF_EASEOUTQUAD)
  later(700, () => show(o.flash, false))
  Transform.getMutable(o.blast).position = V(at)
  ParticleSystem.getMutable(o.blast).active = true
  later(160, () => (ParticleSystem.getMutable(o.blast).active = false))
}

export function dropAllPlatforms(o: OverloadRefs): void {
  ;[o.dock, ...o.plats].forEach((e) => moveRoot(e, DOWN_Y, 1400, EasingFunction.EF_EASEINQUAD))
  setRelay(o, null, 0)
  for (const e of [...o.aims, ...o.rings, ...o.lances, ...o.beams, ...o.cores]) show(e, false)
}

export function resetOverload(o: OverloadRefs): void {
  ;[o.dock, ...o.plats].forEach((e, i) => {
    if (Tween.has(e)) Tween.deleteFrom(e)
    const p = i === 0 ? DOCK_POS : PLATFORM_POS[i - 1]
    const t = Transform.getMutable(e)
    t.position = Vector3.create(p.x, DOWN_Y, p.z)
    t.scale = Vector3.One()
    tree(e, false)
  })
  setRelay(o, null, 0)
  for (const e of [...o.aims, ...o.rings, ...o.lances, ...o.beams, ...o.cores, o.flash]) show(e, false)
  if (ParticleSystem.get(o.blast).active) ParticleSystem.getMutable(o.blast).active = false
}
