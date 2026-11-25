import {
  EasingFunction,
  engine,
  Entity,
  GltfContainer,
  MeshCollider,
  MeshRenderer,
  Transform,
  Tween
} from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { COLLAPSE_MS, VENT_PLATE_POS } from '../logic/constants.ts'
import { COLOR, paint, part, setShape, show } from './arena.ts'

// Titan from assets/models (docs/assets.md), centred on the arena (24, 24) and turned 180 degrees so its front
// faces the spawn (-z). Gameplay uses invisible primitive colliders plus visible core/vent markers; their standing
// layout must match CHECKPOINT_POS / VENT_PLATE_POS / STEAM_ZONES / ARM_ZONE in logic/constants.ts.
type Pose = { pos: Vector3; scale: Vector3; rot?: Quaternion }
type Part = { e: Entity; seated: Pose; standing: Pose }
type Frame = { pos: Vector3; rot: Quaternion }

const V = Vector3.create
const ONE = V(1, 1, 1)
// Uniform model scale: puts the torso's shoulder deck (part-local y 5.3 above the hip at 6.4) at y 13.
const S = 13 / 11.7
const SS = V(S, S, S)
const BASE = V(24, 0, 24)
const YAW = Quaternion.fromEulerDegrees(0, 180, 0)
// Forward pitch in the model's own frame (positive tips the top toward the boss's front).
const pitch = (deg: number) => Quaternion.multiply(YAW, Quaternion.fromEulerDegrees(deg, 0, 0))
// World point of a part-local offset (model metres, DCL axes) on a part at `origin` with rotation `q`.
const at = (origin: Vector3, q: Quaternion, local: Vector3) =>
  Vector3.add(origin, Vector3.rotate(Vector3.scale(local, S), q))

// Dormant pose proposal from docs/assets.md: torso sunk 1.5 m and pitched 15 degrees, head a further 25.
const TORSO: { seated: Frame; standing: Frame } = {
  seated: { pos: V(24, 4.9 * S, 24), rot: pitch(15) },
  standing: { pos: V(24, 6.4 * S, 24), rot: YAW }
}
const HEAD: { seated: Frame; standing: Frame } = {
  seated: { pos: at(TORSO.seated.pos, TORSO.seated.rot, V(0, 5.6, 0)), rot: pitch(40) },
  standing: { pos: at(TORSO.standing.pos, YAW, V(0, 5.6, 0)), rot: YAW }
}
const onPart = (f: { seated: Frame; standing: Frame }, local: Vector3, scale: Vector3) => ({
  seated: { pos: at(f.seated.pos, f.seated.rot, local), scale, rot: f.seated.rot },
  standing: { pos: at(f.standing.pos, f.standing.rot, local), scale, rot: f.standing.rot }
})

export interface BossRefs {
  parts: Part[]
  chestCore: Entity
  headCore: Entity
  armR: Entity // pivot on the +x shoulder; its sweep crosses the torso top
  vents: Entity[]
  shield: Entity
  platforms: { e: Entity; scale: Vector3 }[]
}

function model(src: string, seated: Pose, standing: Pose): Part {
  const e = engine.addEntity()
  Transform.create(e, { position: seated.pos, scale: seated.scale, rotation: seated.rot })
  GltfContainer.create(e, { src: `assets/models/${src}.glb` })
  return { e, seated, standing }
}

function make(seated: Pose, standing: Pose, hex: string, opts: Parameters<typeof part>[3] = {}): Part {
  const e = part(seated.pos, seated.scale, hex, opts)
  if (seated.rot) Transform.getMutable(e).rotation = seated.rot
  return { e, seated, standing }
}

// Arm pivot in world axes (so the sweep is a plain z rotation); the model child carries the 180 degree turn.
// Seated, the hand hangs 25 degrees toward the front (-z).
function pivotArm(src: string, localShoulder: Vector3): Part {
  const seated = {
    pos: at(TORSO.seated.pos, TORSO.seated.rot, localShoulder),
    scale: ONE,
    rot: Quaternion.fromEulerDegrees(25, 0, 0)
  }
  const standing = { pos: at(TORSO.standing.pos, YAW, localShoulder), scale: ONE, rot: Quaternion.Identity() }
  const pivot = engine.addEntity()
  Transform.create(pivot, { position: seated.pos, rotation: seated.rot })
  const arm = engine.addEntity()
  Transform.create(arm, { parent: pivot, scale: SS, rotation: YAW })
  GltfContainer.create(arm, { src: `assets/models/${src}.glb` })
  return { e: pivot, seated, standing }
}

// Climb route: helix of steps around the standing titan (radius 6 m, +0.7 m and 25 degrees per step),
// from the foot safe ring up the left side to the shoulder, then a bridge onto the torso top (y 13).
function platformLayout(): { pos: Vector3; scale: Vector3 }[] {
  const out: { pos: Vector3; scale: Vector3 }[] = []
  for (let i = 1; i <= 18; i++) {
    const a = (i * 25 * Math.PI) / 180
    out.push({ pos: V(24 - 6 * Math.sin(a), 0.7 * i - 0.2, 24 - 6 * Math.cos(a)), scale: V(2.4, 0.4, 2.4) })
  }
  out.push({ pos: V(20.1, 12.8, 24), scale: V(2.4, 0.4, 2) })
  for (const p of VENT_PLATE_POS) out.push({ pos: V(p.x, p.y - 0.2, p.z), scale: V(2, 0.4, 2) })
  return out
}

export function buildBoss(): BossRefs {
  const parts: Part[] = []
  const add = (p: Part) => (parts.push(p), p.e)
  const hidden = { hidden: true }
  const still = { pos: BASE, scale: SS, rot: YAW }

  add(model('boss_legs', still, still))
  add(model('boss_torso', { ...TORSO.seated, scale: SS }, { ...TORSO.standing, scale: SS }))
  add(model('boss_head', { ...HEAD.seated, scale: SS }, { ...HEAD.standing, scale: SS }))
  // Invisible colliders (the models have none). Standing torso box: x 20.5..27.5, y 7..13, z 22..26.
  const legsBox = { pos: V(24, 3.5, 24), scale: V(5, 7, 3) }
  add(make(legsBox, legsBox, COLOR.metal, hidden))
  add(make({ pos: V(24, 5.5, 24), scale: V(7, 5, 4) }, { pos: V(24, 10, 24), scale: V(7, 6, 4) }, COLOR.metal, hidden))
  // Head box sits behind the head core so the core stays clickable.
  const headBox = onPart(HEAD, V(0, 1.5, -0.45), V(2.2, 3, 1.6))
  add(make({ ...headBox.seated, rot: undefined }, { ...headBox.standing, rot: undefined }, COLOR.metal, hidden))

  const chest = onPart(TORSO, V(0, 3.1, 2.0), V(1.2 * S, 1.2 * S, 1.2 * S))
  const chestCore = add(
    make(chest.seated, chest.standing, COLOR.cyan, { shape: 'sphere', collider: true, emissive: 1 })
  )
  const head = onPart(HEAD, V(0, 2.6, 1.02), V(0.6 * S, 0.6 * S, 0.6 * S))
  const headCore = add(make(head.seated, head.standing, COLOR.dark, { shape: 'sphere', collider: true }))
  // Glowing panels on the model's back vent housings, one under each vent plate (index order = VENT_PLATE_POS).
  const vents = VENT_PLATE_POS.map((p) => {
    const v = onPart(TORSO, V(-(p.x - 24) / S, 3.4, -2.4), V(1.6 * S, 1.8 * S, 0.1))
    return add(make(v.seated, v.standing, COLOR.red, { emissive: 1 }))
  })
  // The boss's left arm ends up on the world +x side after the turn.
  add(pivotArm('boss_arm_r', V(3.3, 4.4, 0)))
  const armR = add(pivotArm('boss_arm_l', V(-3.3, 4.4, 0)))

  const shield = part(V(24, 6, 23), V(15, 15, 15), COLOR.cyan, { shape: 'sphere', emissive: 0.5, alpha: 0.12 })
  const platforms = platformLayout().map(({ pos, scale }) => {
    const e = engine.addEntity()
    Transform.create(e, { position: pos, scale })
    return { e, scale }
  })
  return { parts, chestCore, headCore, armR, vents, shield, platforms }
}

export function poseBoss(b: BossRefs, which: 'seated' | 'standing', ms: number): void {
  for (const p of b.parts) {
    const to = p[which]
    const rot = to.rot ?? Quaternion.Identity()
    if (ms <= 0) {
      Tween.deleteFrom(p.e)
      const t = Transform.getMutable(p.e)
      t.position = to.pos
      t.scale = to.scale
      t.rotation = rot
      continue
    }
    const t = Transform.get(p.e)
    Tween.setMoveRotateScale(p.e, {
      position: { start: t.position, end: to.pos },
      rotation: { start: t.rotation, end: rot },
      scale: { start: t.scale, end: to.scale },
      duration: ms,
      easingFunction: EasingFunction.EF_EASESINE // in-out
    })
  }
}

export function collapseBoss(b: BossRefs): void {
  for (const p of b.parts) {
    const from = Transform.get(p.e).position
    Tween.setMove(p.e, from, V(from.x, from.y - 18, from.z), COLLAPSE_MS, EasingFunction.EF_EASEINQUAD)
  }
}

// -100 rather than -90 lifts the hand a little so the arm reads above the shoulder deck.
export function sweepArm(b: BossRefs, out: boolean): void {
  const down = Quaternion.Identity()
  const across = Quaternion.fromEulerDegrees(0, 0, -100)
  Tween.setRotate(b.armR, out ? down : across, out ? across : down, out ? 300 : 600)
}

export function setPlatforms(b: BossRefs, on: boolean): void {
  for (const p of b.platforms) {
    if (on) {
      setShape(p.e, 'box', true)
      paint(p.e, COLOR.metal)
    } else {
      MeshRenderer.deleteFrom(p.e)
      MeshCollider.deleteFrom(p.e)
    }
  }
}

export function setShield(b: BossRefs, up: boolean): void {
  show(b.shield, up)
}
