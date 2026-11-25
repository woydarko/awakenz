import { EasingFunction, engine, Entity, MeshCollider, MeshRenderer, Transform, Tween } from '@dcl/sdk/ecs'
import { Quaternion, Vector3 } from '@dcl/sdk/math'
import { COLLAPSE_MS, VENT_PLATE_POS } from '../logic/constants.ts'
import { COLOR, paint, part, setShape, show } from './arena.ts'

// Primitive titan centred on the arena (24, 24), front facing the spawn (-z).
// Standing layout must match CHECKPOINT_POS / VENT_PLATE_POS / STEAM_ZONES / ARM_ZONE in logic/constants.ts.
type Pose = { pos: Vector3; scale: Vector3 }
type Part = { e: Entity; seated: Pose; standing: Pose }

const V = Vector3.create
const ONE = V(1, 1, 1)

export interface BossRefs {
  parts: Part[]
  chestCore: Entity
  headCore: Entity
  armR: Entity // pivot at the right shoulder; its sweep crosses the torso top
  vents: Entity[]
  shield: Entity
  platforms: { e: Entity; scale: Vector3 }[]
}

function make(seated: Pose, standing: Pose, hex: string, opts: Parameters<typeof part>[3] = {}): Part {
  return { e: part(seated.pos, seated.scale, hex, opts), seated, standing }
}

function pivotArm(seatedPos: Vector3, standingPos: Vector3, parts: Part[]): Entity {
  const pivot = engine.addEntity()
  Transform.create(pivot, { position: seatedPos })
  part(V(0, -2.75, 0), V(1.5, 5.5, 1.5), COLOR.metal, { parent: pivot })
  parts.push({ e: pivot, seated: { pos: seatedPos, scale: ONE }, standing: { pos: standingPos, scale: ONE } })
  return pivot
}

// Climb route: helix of steps around the standing titan (radius 6 m, +0.7 m and 25 degrees per step),
// from the foot safe ring up the left side to the shoulder, then a bridge onto the torso top (y 13).
function platformLayout(): { pos: Vector3; scale: Vector3 }[] {
  const out: { pos: Vector3; scale: Vector3 }[] = []
  for (let i = 1; i <= 18; i++) {
    const a = (i * 25 * Math.PI) / 180
    out.push({ pos: V(24 - 6 * Math.sin(a), 0.7 * i - 0.2, 24 - 6 * Math.cos(a)), scale: V(2.4, 0.4, 2.4) })
  }
  out.push({ pos: V(19.75, 12.8, 24), scale: V(1.5, 0.4, 2) })
  for (const p of VENT_PLATE_POS) out.push({ pos: V(p.x, p.y - 0.2, p.z), scale: V(2, 0.4, 2) })
  return out
}

export function buildBoss(): BossRefs {
  const parts: Part[] = []
  const add = (p: Part) => (parts.push(p), p.e)
  const solid = { collider: true }
  add(make({ pos: V(24, 1.5, 24), scale: V(7, 3, 5) }, { pos: V(24, 3.5, 24), scale: V(5, 7, 3) }, COLOR.metal, solid))
  add(make({ pos: V(24, 5.5, 24), scale: V(7, 5, 4) }, { pos: V(24, 10, 24), scale: V(7, 6, 4) }, COLOR.metal, solid))
  add(
    make(
      { pos: V(24, 9.25, 24), scale: V(2.5, 2.5, 2.5) },
      { pos: V(24, 14.25, 24), scale: V(2.5, 2.5, 2.5) },
      COLOR.metal,
      solid
    )
  )
  const chestCore = add(
    make(
      { pos: V(24, 5.5, 21.9), scale: V(1.6, 1.6, 1.6) },
      { pos: V(24, 10, 21.9), scale: V(1.6, 1.6, 1.6) },
      COLOR.cyan,
      {
        shape: 'sphere',
        collider: true,
        emissive: 1
      }
    )
  )
  const headCore = add(
    make({ pos: V(24, 9.25, 22.65), scale: V(1, 1, 1) }, { pos: V(24, 14.25, 22.65), scale: V(1, 1, 1) }, COLOR.dark, {
      shape: 'sphere',
      collider: true
    })
  )
  const vents = [22, 26].map((x) =>
    add(
      make(
        { pos: V(x, 7, 26.3), scale: V(1.2, 1.2, 0.6) },
        { pos: V(x, 13.6, 26.6), scale: V(1.2, 1.2, 0.6) },
        COLOR.red,
        { emissive: 1 }
      )
    )
  )
  pivotArm(V(19.75, 7.5, 24), V(19.75, 12.5, 24), parts)
  const armR = pivotArm(V(28.25, 7.5, 24), V(28.25, 12.5, 24), parts)

  const shield = part(V(24, 5, 24), V(12, 12, 12), COLOR.cyan, { shape: 'sphere', emissive: 0.5, alpha: 0.12 })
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
    if (ms <= 0) {
      Tween.deleteFrom(p.e)
      const t = Transform.getMutable(p.e)
      t.position = to.pos
      t.scale = to.scale
      t.rotation = Quaternion.Identity()
      continue
    }
    const t = Transform.get(p.e)
    Tween.setMoveRotateScale(p.e, {
      position: { start: t.position, end: to.pos },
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

export function sweepArm(b: BossRefs, out: boolean): void {
  const down = Quaternion.Identity()
  const across = Quaternion.fromEulerDegrees(0, 0, -90)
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
