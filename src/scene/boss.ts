import { ColliderLayer, EasingFunction, engine, Entity, GltfContainer, Transform, Tween } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { BOSS_ORIGIN } from '../logic/constants.ts'
import { COLOR, part, show } from './arena.ts'
import { RIG_CORES, RIG_PARTS, RIG_SWEEP, type RigPose } from './rig.ts'

// AUGUR, the kneeling titan (assets/models/boss_*.glb, rig in boss_rig.json -> rig.ts). Parts are flat entities
// tweened between the seated (phase 1) and kneel (phase 2) poses. The rig is boss-local facing +Z; the scene turns
// it 180 degrees about BOSS_ORIGIN so it faces the spawn. Walk surfaces are `_collider` meshes inside the GLBs;
// the cores and vent pads are primitives on the parts so the game can recolour and click them.
export type Pose = { pos: Vector3; rot: Quaternion; scale: Vector3 }
export type Part = { e: Entity; seated: Pose; kneel: Pose }
type V3 = [number, number, number]

const V = Vector3.create
const ONE = V(1, 1, 1)
const ORIGIN = V(BOSS_ORIGIN.x, BOSS_ORIGIN.y, BOSS_ORIGIN.z)
const YAW = Quaternion.fromEulerDegrees(0, 180, 0)

const local = (r: RigPose) => ({
  pos: V(...r.pos),
  rot: Quaternion.create(r.quat[0], r.quat[1], r.quat[2], r.quat[3])
})
const toWorld = (p: { pos: Vector3; rot: Quaternion }, scale = ONE): Pose => ({
  pos: Vector3.add(ORIGIN, Vector3.rotate(p.pos, YAW)),
  rot: Quaternion.multiply(YAW, p.rot),
  scale
})
// A point fixed to a part: part pose (boss-local) applied to a part-local offset.
const onPart = (p: { pos: Vector3; rot: Quaternion }, off: V3) => ({
  pos: Vector3.add(p.pos, Vector3.rotate(V(...off), p.rot)),
  rot: p.rot
})

// Left arm sweep: rotate the kneel transform about the rig pivot/axis by `deg` (boss-local), then to world.
function swept(name: string, deg: number): Pose {
  const k = local(RIG_PARTS[name].kneel)
  const pivot = V(...RIG_SWEEP.pivot)
  const r = Quaternion.fromAngleAxis(deg, V(...RIG_SWEEP.axis))
  return toWorld({
    pos: Vector3.add(pivot, Vector3.rotate(Vector3.subtract(k.pos, pivot), r)),
    rot: Quaternion.multiply(r, k.rot)
  })
}

export interface BossRefs {
  parts: Part[]
  byName: Record<string, Part> // GLB parts by rig name
  markers: (Part & { parent: string })[] // primitives riding on a GLB part (cores, vent pads)
  chestCore: Entity
  headCore: Entity
  socketCap: Entity // hides the GLB's own head ball once the core floats away
  chestCap: Entity // hides the GLB's own chest core once it is spent
  arm: { name: string; e: Entity }[] // parts that do the sweep
  vents: Entity[]
  shield: Entity
}

function place(e: Entity, p: Pose): void {
  const t = Transform.getMutable(e)
  t.position = p.pos
  t.rotation = p.rot
  t.scale = p.scale
}

function tweenTo(e: Entity, to: Pose, ms: number, ease = EasingFunction.EF_EASESINE): void {
  const t = Transform.get(e)
  Tween.setMoveRotateScale(e, {
    position: { start: t.position, end: to.pos },
    rotation: { start: t.rotation, end: to.rot },
    scale: { start: t.scale, end: to.scale },
    duration: ms,
    easingFunction: ease
  })
}

export function buildBoss(): BossRefs {
  const parts: Part[] = []
  const byName: Record<string, Part> = {}
  const markers: (Part & { parent: string })[] = []
  const arm: { name: string; e: Entity }[] = []
  for (const [name, p] of Object.entries(RIG_PARTS)) {
    const e = engine.addEntity()
    const seated = toWorld(local(p.seated))
    Transform.create(e, { position: seated.pos, rotation: seated.rot })
    // Physics layer only: the walk colliders must not swallow clicks meant for the cores.
    GltfContainer.create(e, { src: `assets/models/${p.file}`, invisibleMeshesCollisionMask: ColliderLayer.CL_PHYSICS })
    byName[name] = { e, seated, kneel: toWorld(local(p.kneel)) }
    parts.push(byName[name])
    if (RIG_SWEEP.parts.includes(name)) arm.push({ name, e })
  }

  // Primitive markers riding on a part in both poses.
  const marker = (partName: string, off: V3, scale: Vector3, hex: string, opts: Parameters<typeof part>[3]) => {
    const rp = RIG_PARTS[partName]
    const seated = toWorld(onPart(local(rp.seated), off), scale)
    const kneel = toWorld(onPart(local(rp.kneel), off), scale)
    const e = part(seated.pos, scale, hex, opts)
    Transform.getMutable(e).rotation = seated.rot
    parts.push({ e, seated, kneel })
    markers.push({ e, seated, kneel, parent: partName })
    return e
  }
  const d = (r: number) => V(2 * r, 2 * r, 2 * r)
  const sphere = { shape: 'sphere' as const, collider: true }
  const chestCore = marker(RIG_CORES.chest.part, RIG_CORES.chest.local, d(RIG_CORES.chest.radius), COLOR.cyan, {
    ...sphere,
    emissive: 1
  })
  const headCore = marker(RIG_CORES.head.part, RIG_CORES.head.local, d(RIG_CORES.head.radius), COLOR.dark, sphere)
  // Dark cap over the glowing ball baked into boss_head.glb: shown once the core floats free (final), so the head
  // shows an empty socket instead of a second core.
  const socketCap = marker(RIG_CORES.head.part, RIG_CORES.head.local, d(RIG_CORES.head.radius * 1.08), COLOR.dark, {
    shape: 'sphere'
  })
  show(socketCap, false)
  // Same for the chest: boss_torso.glb bakes a glowing core that pokes 0.75 m out of the socket; a bigger dark,
  // faintly ember-lit cap covers it once the chest core is spent (transform).
  const chestCap = marker(RIG_CORES.chest.part, RIG_CORES.chest.local, d(RIG_CORES.chest.radius * 1.6), '#2A0D08', {
    shape: 'sphere',
    emissive: 0.4
  })
  show(chestCap, false)
  // Glowing pads on the back deck at each vent stand spot (index order = VENT_PLATE_POS: rig x -2.2, then +2.2).
  // Torso-local offset = rig ventPlate - torso kneel pos (0, 8.8, -2.2), lifted 3 cm above the deck.
  const vents = [-2.2, 2.2].map((x) => marker('torso', [x, 8.23, -2.4], V(1.4, 0.05, 1), COLOR.red, { emissive: 1 }))

  const shield = part(V(24, 8, 25), V(22, 22, 22), COLOR.cyan, { shape: 'sphere', emissive: 0.5, alpha: 0.12 })
  return { parts, byName, markers, chestCore, headCore, socketCap, chestCap, arm, vents, shield }
}

// 'standing' = the kneeling climb pose.
export function poseBoss(b: BossRefs, which: 'seated' | 'standing', ms: number): void {
  for (const p of b.parts) {
    const to = which === 'seated' ? p.seated : p.kneel
    if (ms <= 0) {
      Tween.deleteFrom(p.e)
      place(p.e, to)
    } else tweenTo(p.e, to, ms)
  }
}

// Arm cycle visuals: raise during the telegraph, sweep across the back deck, then back to the kneel pose.
export function sweepArm(b: BossRefs, stage: 'raise' | 'sweep' | 'rest', ms: number): void {
  const deg = stage === 'rest' ? 0 : stage === 'raise' ? RIG_SWEEP.fromDeg : RIG_SWEEP.toDeg
  const ease = stage === 'sweep' ? EasingFunction.EF_EASEINQUAD : EasingFunction.EF_EASESINE
  for (const a of b.arm) tweenTo(a.e, swept(a.name, deg), ms, ease)
}

export function setShield(b: BossRefs, up: boolean): void {
  show(b.shield, up)
}
