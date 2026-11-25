import {
  engine,
  Entity,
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
  opts: { shape?: Shape; collider?: boolean; emissive?: number; alpha?: number; parent?: Entity; yawDeg?: number } = {}
): Entity {
  const e = engine.addEntity()
  Transform.create(e, {
    position: pos,
    scale,
    rotation: Quaternion.fromEulerDegrees(0, opts.yawDeg ?? 0, 0),
    parent: opts.parent
  })
  setShape(e, opts.shape ?? 'box', opts.collider ?? false)
  paint(e, hex, opts.emissive ?? 0, opts.alpha ?? 1)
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

  // Spawn platform and gate (arena edge at z = 6).
  part(Vector3.create(24, 0.5, 3), Vector3.create(8, 1, 4), COLOR.metal, { collider: true })
  part(Vector3.create(20.5, 3, 6.5), Vector3.create(1, 6, 1), COLOR.metal, { collider: true })
  part(Vector3.create(27.5, 3, 6.5), Vector3.create(1, 6, 1), COLOR.metal, { collider: true })
  part(Vector3.create(24, 6.5, 6.5), Vector3.create(8, 1, 1), COLOR.metal, { collider: true })
  part(Vector3.create(24, 6.0, 6.0), Vector3.create(6, 0.15, 0.05), COLOR.cyan, { emissive: 2 })

  const pylonCaps = PYLON_POS.map((p) => {
    part(Vector3.create(p.x, 1.5, p.z), Vector3.create(1.2, 3, 1.2), COLOR.metal, { shape: 'cylinder', collider: true })
    return part(Vector3.create(p.x, 3.4, p.z), Vector3.create(0.9, 0.9, 0.9), COLOR.white, { shape: 'sphere' })
  })
  return { floor, safeRing, pylonCaps }
}
