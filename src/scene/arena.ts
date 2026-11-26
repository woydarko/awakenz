import {
  engine,
  Entity,
  GltfContainer,
  SkyboxTime,
  Material,
  MaterialTransparencyMode,
  MeshCollider,
  MeshRenderer,
  Transform,
  VisibilityComponent
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import { ARENA_CENTER, ARENA_RADIUS_M, FOOT_SAFE_POS, FOOT_SAFE_RADIUS_M, PYLON_POS } from '../logic/constants.ts'

// World palette from docs/DESIGN_SYSTEM.md section 5.
export const COLOR = {
  floor: '#1A2129',
  metal: '#2B3440',
  cyan: '#22D3EE',
  red: '#FF5A36',
  white: '#F2F5F7',
  dark: '#0B0F14'
}

export type Shape = 'box' | 'cylinder' | 'sphere'

export function paint(e: Entity, hex: string, emissive = 0, alpha = 1): void {
  const c = Color3.fromHexString(hex)
  Material.setPbrMaterial(e, {
    albedoColor: Color4.create(c.r, c.g, c.b, alpha),
    emissiveColor: emissive > 0 ? c : undefined,
    emissiveIntensity: emissive,
    metallic: 0.4,
    roughness: 0.6,
    transparencyMode: alpha < 1 ? MaterialTransparencyMode.MTM_ALPHA_BLEND : undefined
  })
}

export function setShape(e: Entity, shape: Shape, collider: boolean): void {
  if (shape === 'box') MeshRenderer.setBox(e)
  else if (shape === 'cylinder') MeshRenderer.setCylinder(e)
  else MeshRenderer.setSphere(e)
  if (!collider) return
  if (shape === 'box') MeshCollider.setBox(e)
  else if (shape === 'cylinder') MeshCollider.setCylinder(e)
  else MeshCollider.setSphere(e)
}

export function part(
  pos: Vector3,
  scale: Vector3,
  hex: string,
  opts: {
    shape?: Shape
    collider?: boolean
    emissive?: number
    alpha?: number
    parent?: Entity
    yawDeg?: number
    hidden?: boolean // collider only, no mesh: stands in for a model that has no colliders
  } = {}
): Entity {
  const e = engine.addEntity()
  Transform.create(e, {
    position: pos,
    scale,
    rotation: Quaternion.fromEulerDegrees(0, opts.yawDeg ?? 0, 0),
    parent: opts.parent
  })
  if (opts.hidden) {
    if (opts.shape === 'cylinder') MeshCollider.setCylinder(e)
    else MeshCollider.setBox(e)
    return e
  }
  setShape(e, opts.shape ?? 'box', opts.collider ?? false)
  paint(e, hex, opts.emissive ?? 0, opts.alpha ?? 1)
  return e
}

// Static model from assets/models (docs/assets.md).
export function prop(src: string, pos: Vector3, yawDeg = 0): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position: pos, rotation: Quaternion.fromEulerDegrees(0, yawDeg, 0) })
  GltfContainer.create(e, { src: `assets/models/${src}.glb` })
  return e
}

export function show(e: Entity, visible: boolean): void {
  VisibilityComponent.createOrReplace(e, { visible })
}

export interface ArenaRefs {
  floor: Entity
  safeRing: Entity
  pylonCaps: Entity[]
}

export function buildArena(): ArenaRefs {
  // Fixed late-afternoon sky (15:30): the dark titan reads badly at night (review item 5).
  SkyboxTime.createOrReplace(engine.RootEntity, { fixedTime: 15.5 * 3600 })
  const c = ARENA_CENTER
  const floor = part(
    Vector3.create(c.x, -0.04, c.z),
    Vector3.create(ARENA_RADIUS_M * 2, 0.12, ARENA_RADIUS_M * 2),
    COLOR.floor,
    {
      shape: 'cylinder',
      collider: true
    }
  )
  // Safe ring at the titan's foot, shown in phase 2 when the floor is electrified.
  const d = FOOT_SAFE_RADIUS_M * 2
  const safeRing = part(
    Vector3.create(FOOT_SAFE_POS.x, 0.04, FOOT_SAFE_POS.z),
    Vector3.create(d, 0.04, d),
    COLOR.cyan,
    {
      shape: 'cylinder',
      emissive: 1,
      alpha: 0.45
    }
  )
  show(safeRing, false)

  // Spawn platform and gate (arena edge at z = 6). Gate pillars at x +-3.6, plinths 2.2 x 2.4, 9.4 m tall incl. beam.
  part(Vector3.create(24, 0.5, 3), Vector3.create(8, 1, 4), COLOR.metal, { collider: true })
  prop('arena_gate', Vector3.create(24, 0, 6.5))
  for (const dx of [-3.6, 3.6])
    part(Vector3.create(24 + dx, 4.7, 6.5), Vector3.create(2.2, 9.4, 2.4), COLOR.metal, { hidden: true })

  // Rim: 12 segments of 30 degrees around the centre; segment 6 (facing -z) is where the gate stands.
  for (let i = 0; i < 12; i++) if (i !== 6) prop('arena_rim', Vector3.create(c.x, 0, c.z), i * 30)
  // One skyline prop, back-right corner outside the rim (footprint 4.4 m, 19.2 m tall).
  prop('skyline_tower', Vector3.create(42.5, 0, 42.5))
  part(Vector3.create(42.5, 9.6, 42.5), Vector3.create(4.4, 19.2, 4.4), COLOR.metal, { hidden: true })

  // Pylon model (5.6 m, base radius 1.4); the cap sphere above its crystal shows the charge state.
  const pylonCaps = PYLON_POS.map((p) => {
    prop('arena_pylon', Vector3.create(p.x, 0, p.z))
    part(Vector3.create(p.x, 2.8, p.z), Vector3.create(2.4, 5.6, 2.4), COLOR.metal, { shape: 'cylinder', hidden: true })
    return part(Vector3.create(p.x, 6.3, p.z), Vector3.create(0.7, 0.7, 0.7), COLOR.white, { shape: 'sphere' })
  })
  return { floor, safeRing, pylonCaps }
}
