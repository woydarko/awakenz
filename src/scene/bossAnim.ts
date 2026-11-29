import { EasingFunction, Entity, Transform, Tween } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { COLLAPSE_MS } from '../logic/constants.ts'
import type { Vec3 } from '../logic/types.ts'
import type { BossRefs, Part, Pose } from './boss.ts'

// Scene-side boss animation (review A1-A4). Visual only: hit boxes, timings and positions stay in src/logic.
// The boss faces -Z in the world; positive rotation about world X swings a hanging arm toward the front and up.
const X = Vector3.create(1, 0, 0)
const Y = Vector3.create(0, 1, 0)
type Side = 'l' | 'r'
type Mode = 'seated' | 'kneel' | 'off'

function set(e: Entity, pos: Vector3, rot: Quaternion): void {
  if (Tween.has(e)) Tween.deleteFrom(e)
  const t = Transform.getMutable(e)
  t.position = pos
  t.rotation = rot
}

// Pose of `base` after its parent (base pose `pivot`) moved to `pivotNow` and turned by `r` about itself.
function follow(base: Pose, pivot: Pose, pivotNow: Vector3, r: Quaternion): { pos: Vector3; rot: Quaternion } {
  return {
    pos: Vector3.add(pivotNow, Vector3.rotate(Vector3.subtract(base.pos, pivot.pos), r)),
    rot: Quaternion.multiply(r, base.rot)
  }
}

// --- A3: flinch (boss hit) and stagger (shield broken): torso pitches back about the hip, then recovers.
let flinchAt = -1e9
let flinchDeg = 0
let flinchUp = 1
let flinchDown = 1
export function flinch(nowMs: number, stagger: boolean): void {
  flinchAt = nowMs
  flinchDeg = stagger ? 14 : 6
  flinchUp = stagger ? 250 : 90
  flinchDown = stagger ? 1200 : 400
}
function flinchAngle(nowMs: number): number {
  const t = nowMs - flinchAt
  if (t < 0) return 0
  if (t < flinchUp) return (flinchDeg * t) / flinchUp
  return Math.max(0, flinchDeg * (1 - (t - flinchUp) / flinchDown))
}

// --- A2: idle breathing (seated only; the kneeling torso carries the climb colliders) and head yaw to the player.
let headYaw = 0
export function animateBoss(b: BossRefs, mode: Mode, nowMs: number, dtMs: number, player: Vec3): void {
  if (mode === 'off') return
  const pose = (p: Part) => (mode === 'seated' ? p.seated : p.kneel)
  const torso = b.byName.torso
  const head = b.byName.head
  const tb = pose(torso)
  const hb = pose(head)
  const seated = mode === 'seated'
  const dy = seated ? 0.12 * Math.sin((nowMs / 3200) * 2 * Math.PI) : 0
  const rf = Quaternion.fromAngleAxis(seated ? -flinchAngle(nowMs) : 0, X) // negative = top tips away from the player
  const torsoNow = Vector3.add(tb.pos, Vector3.create(0, dy, 0))
  if (seated) {
    set(torso.e, torsoNow, Quaternion.multiply(rf, tb.rot))
    for (const m of b.markers) {
      if (m.parent !== 'torso') continue
      const f = follow(pose(m), tb, torsoNow, rf)
      set(m.e, f.pos, f.rot)
    }
  }
  const h = seated ? follow(hb, tb, torsoNow, rf) : { pos: hb.pos, rot: hb.rot }
  // Yaw 0 = facing -Z; clamp so the head never turns past its shoulders.
  const want = Math.max(-35, Math.min(35, (Math.atan2(-(player.x - h.pos.x), -(player.z - h.pos.z)) * 180) / Math.PI))
  headYaw += (want - headYaw) * Math.min(1, dtMs / 400)
  const ry = Quaternion.fromAngleAxis(headYaw, Y)
  set(head.e, h.pos, Quaternion.multiply(ry, h.rot))
  const r = Quaternion.multiply(ry, rf)
  for (const m of b.markers) {
    if (m.parent !== 'head') continue
    const f = follow(pose(m), hb, h.pos, r)
    if (m.e === b.headCore && floatAt >= 0) f.pos = Vector3.add(f.pos, Vector3.create(0, floatLift(nowMs), 0))
    set(m.e, f.pos, f.rot)
    if (m.e !== b.headCore) continue
    swellNow += (swellTo - swellNow) * Math.min(1, dtMs / 150)
    Transform.getMutable(m.e).scale = Vector3.scale(pose(m).scale, swellNow)
  }
}

// Overload: the freed core swells with every relay beam (1 = normal size).
let swellTo = 1
let swellNow = 1
export function setCoreSwell(mult: number): void {
  swellTo = mult
}

// --- Final: with both vents broken the head core tears loose and hovers over the head, bobbing.
const FLOAT_RISE_MS = 1500
const FLOAT_UP_M = 2.2
const FLOAT_BOB_M = 0.3
let floatAt = -1
export function floatHeadCore(nowMs: number): void {
  floatAt = nowMs
}
function floatLift(nowMs: number): number {
  const k = Math.min(1, (nowMs - floatAt) / FLOAT_RISE_MS)
  const ease = 1 - (1 - k) * (1 - k)
  return FLOAT_UP_M * ease + FLOAT_BOB_M * k * Math.sin(nowMs / 450)
}

export function resetBossAnim(): void {
  flinchAt = -1e9
  headYaw = 0
  floatAt = -1
  swellTo = 1
  swellNow = 1
}

// --- A1: phase-1 arm attacks in the seated pose. The arm (upper + fore) turns as one about the shoulder joint.
function armTo(b: BossRefs, side: Side, r: Quaternion, ms: number, ease: EasingFunction): void {
  const upper = b.byName[`upperarm_${side}`]
  const pivot = upper.seated.pos
  for (const p of [upper, b.byName[`forearm_${side}`]]) {
    const to = follow(p.seated, upper.seated, pivot, r)
    const t = Transform.get(p.e)
    Tween.setMoveRotateScale(p.e, {
      position: { start: t.position, end: to.pos },
      rotation: { start: t.rotation, end: to.rot },
      scale: { start: t.scale, end: p.seated.scale },
      duration: ms,
      easingFunction: ease
    })
  }
}

// Only the left arm attacks: since titan v2 the right arm is the 30 m crane ramp, planted behind the body.
export const ATTACK_ARM: Side[] = ['l']

export function armRaise(b: BossRefs, sides: Side[], ms: number): void {
  for (const s of sides) armTo(b, s, Quaternion.fromAngleAxis(110, X), ms, EasingFunction.EF_EASEOUTQUAD)
}

// Fist comes down toward `target` (yaw clamped to +-60 degrees); null = straight down in front of the boss.
export function armSlam(b: BossRefs, sides: Side[], target: Vec3 | null, ms: number): void {
  for (const s of sides) {
    const shoulder = b.byName[`upperarm_${s}`].seated.pos
    const yaw = target
      ? Math.max(-60, Math.min(60, (Math.atan2(-(target.x - shoulder.x), -(target.z - shoulder.z)) * 180) / Math.PI))
      : 0
    const r = Quaternion.multiply(Quaternion.fromAngleAxis(yaw, Y), Quaternion.fromAngleAxis(35, X))
    armTo(b, s, r, ms, EasingFunction.EF_EASEINQUAD)
  }
}

export function armRest(b: BossRefs, sides: Side[], ms: number): void {
  for (const s of sides) armTo(b, s, Quaternion.Identity(), ms, EasingFunction.EF_EASESINE)
}

// --- Phase 2: the left hand slaps the forearm ramp (review item 4). The arm turns about its shoulder so its
// rest direction (shoulder -> elbow) points first up toward the target, then at it.
export function armSlapKneel(b: BossRefs, target: Vec3, stage: 'raise' | 'hit', ms: number): void {
  const upper = b.byName.upperarm_l
  const fore = b.byName.forearm_l
  const pivot = upper.kneel.pos
  const rest = Vector3.subtract(fore.kneel.pos, pivot)
  const dir = Vector3.subtract(Vector3.create(target.x, target.y, target.z), pivot)
  const to = stage === 'hit' ? dir : Vector3.create(dir.x * 0.5, Math.abs(dir.y) + 8, dir.z * 0.5)
  const r = Quaternion.fromToRotation(rest, to)
  for (const p of [upper, fore]) {
    const f = follow(p.kneel, upper.kneel, pivot, r)
    const t = Transform.get(p.e)
    Tween.setMoveRotateScale(p.e, {
      position: { start: t.position, end: f.pos },
      rotation: { start: t.rotation, end: f.rot },
      scale: { start: t.scale, end: p.kneel.scale },
      duration: ms,
      easingFunction: stage === 'hit' ? EasingFunction.EF_EASEINQUAD : EasingFunction.EF_EASEOUTQUAD
    })
  }
}

// --- A4: collapse. Every part topples forward/sideways with its own spin and lands near the floor.
export function fallApart(b: BossRefs): void {
  b.parts.forEach((p, i) => {
    const t = Transform.get(p.e)
    const side = (((i * 37) % 7) - 3) / 3 // -1..1, fixed per part
    const reach = t.position.y * 0.6
    const end = Vector3.create(
      t.position.x + side * 3,
      Math.max(0.6, t.position.y * 0.1),
      Math.max(8, t.position.z - reach)
    )
    const spin = Quaternion.fromAngleAxis(60 + ((i * 23) % 50), Vector3.normalize(Vector3.create(1, side, 0.3)))
    Tween.setMoveRotateScale(p.e, {
      position: { start: t.position, end },
      rotation: { start: t.rotation, end: Quaternion.multiply(spin, t.rotation) },
      scale: { start: t.scale, end: t.scale },
      duration: COLLAPSE_MS * (0.8 + 0.05 * (i % 5)),
      easingFunction: EasingFunction.EF_EASEINQUAD
    })
  })
}
