import {
  ColliderLayer,
  ColorGradient,
  engine,
  Entity,
  EnvironmentFog,
  GltfContainer,
  GltfNodeModifiers,
  Skybox,
  SkyboxTime,
  Sun,
  Material,
  MaterialTransparencyMode,
  MeshCollider,
  MeshRenderer,
  Transform,
  VisibilityComponent
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import {
  ARENA_CENTER,
  ARENA_RADIUS_M,
  FOOT_SAFE_POS,
  FOOT_SAFE_RADIUS_M,
  PYLON_LAYOUTS,
  PYLON_RANGE_M
} from '../logic/constants.ts'
import type { Vec3 } from '../logic/types.ts'

// World palette from docs/DESIGN_SYSTEM.md section 5.
export const COLOR = {
  floor: '#1A2129',
  metal: '#2B3440',
  cyan: '#22D3EE',
  red: '#FF5A36',
  white: '#F2F5F7',
  power: '#FFB300', // a charged pylon: live current (owner 2026-11-28)
  guide: '#FFD23F', // where to go: beacons, relay column, vent markers (owner 2026-11-30: yellow reads clearly)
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

// Static model from assets/models (docs/assets.md). `solid`: the visible mesh is the collider (models with no
// `_collider` mesh that the player can walk into, e.g. the rim and the wrecks).
export function prop(src: string, pos: Vector3, yawDeg = 0, solid = false): Entity {
  const e = engine.addEntity()
  Transform.create(e, { position: pos, rotation: Quaternion.fromEulerDegrees(0, yawDeg, 0) })
  GltfContainer.create(e, {
    src: `assets/models/${src}.glb`,
    visibleMeshesCollisionMask: solid ? ColliderLayer.CL_PHYSICS : undefined
  })
  return e
}

export function show(e: Entity, visible: boolean): void {
  VisibilityComponent.createOrReplace(e, { visible })
}

export interface ArenaRefs {
  floor: Entity
  safeRing: Entity
  beacon: Entity // tall cyan column over the planted hand: where to go when the titan rises
  pylons: Entity[] // root per pylon (model, collider, cap and range ring move with it)
  pylonModels: Entity[]
  pylonArcs: Entity[][] // short yellow bolts that crawl over a charged pylon
  pylonCaps: Entity[]
  pylonRings: Entity[] // floor circle of the E range; brightens while the player is inside it
  conduits: Entity[] // floor channel from each pylon to the titan; lights up when that pylon is charged
}

const ARCS_PER_PYLON = 5
const CYAN = Color3.fromHexString('#22D3EE')
const POWER = Color3.fromHexString('#FFB300')

// The pylon's crystal and rings (GLB node `pylon_core`): dim cyan when dead, warming to yellow while charging,
// bright yellow once charged.
export function setPylonPower(model: Entity, charge: number, charged: boolean): void {
  const c = charged || charge > 0 ? POWER : CYAN
  // Kept under ~2: brighter blooms to white in the Explorer and the yellow is lost.
  const glow = charged ? 0.9 : charge > 0 ? 0.2 + 0.6 * charge : 0.08
  GltfNodeModifiers.createOrReplace(model, {
    modifiers: [
      {
        path: 'pylon_core',
        material: {
          material: {
            $case: 'pbr',
            pbr: {
              albedoColor: charged || charge > 0 ? Color4.create(c.r * 0.6, c.g * 0.6, c.b * 0.6, 1) : Color4.create(0.12, 0.16, 0.18, 1),
              emissiveColor: c,
              emissiveIntensity: glow,
              metallic: 0,
              roughness: 0.3
            }
          }
        }
      }
    ]
  })
}

// Electricity on a charged pylon: each bolt jumps to a new random spot on the crystal column every call.
// Movement only, no brightness flashing (photosensitivity: small, steady-bright segments).
export function crawlArcs(arcs: Entity[], on: boolean): void {
  arcs.forEach((e) => {
    show(e, on)
    if (!on) return
    const a = Math.random() * Math.PI * 2
    const r = 0.55 + Math.random() * 0.35
    const t = Transform.getMutable(e)
    t.position = Vector3.create(r * Math.sin(a), 1.4 + Math.random() * 4.4, r * Math.cos(a))
    t.rotation = Quaternion.fromEulerDegrees(Math.random() * 180, Math.random() * 360, Math.random() * 180)
    t.scale = Vector3.create(0.05, 0.05, 0.5 + Math.random() * 1.1)
  })
}

// Floor channel from a pylon (stops 1.8 m short of it) to the titan's socket ring (r 8.8).
export function placeConduit(e: Entity, p: Vec3): void {
  const c = ARENA_CENTER
  const dx = p.x - c.x
  const dz = p.z - c.z
  const len = Math.hypot(dx, dz) - 1.8 - 8.8
  const k = (8.8 + len / 2) / Math.hypot(dx, dz)
  const t = Transform.getMutable(e)
  t.position = Vector3.create(c.x + dx * k, 0.06, c.z + dz * k)
  t.scale = Vector3.create(0.35, 0.06, len)
  t.rotation = Quaternion.fromEulerDegrees(0, (Math.atan2(dx, dz) * 180) / Math.PI, 0)
}

// Engine yard around the arena (owner 2026-11-28: the map did not match the titan): steel ground over the whole
// scene, a 9.6 m machine wall on every edge so the default grass and trees stay out of sight, deck detail on the
// arena floor and dead titans from before AUGUR in the corners. Models: assets/source/yard_*.py, arena_deck.py.
// The scene is 7 x 7 parcels (-2..4, base 0,0): local x and z run from YARD_MIN to YARD_MAX, the arena sits in the
// middle 3 x 3 (owner: the yard should be as wide as the wooded island the explorer draws around a scene).
const YARD_MIN = -32
const YARD_MAX = 80
const WALL_MODULES = 10 // per edge; the 12 m module is squeezed to 11.2 m so 10 fill the 112 m edge
const WALL_TALL = 1.8 // 9.6 m module stretched to ~17 m: the explorer's trees outside the scene stay hidden

function buildYard(): void {
  prop('yard_ground', Vector3.create(24, 0, 24))
  prop('arena_deck', Vector3.create(24, 0, 24))
  const len = YARD_MAX - YARD_MIN
  const step = len / WALL_MODULES
  const mid = (YARD_MIN + YARD_MAX) / 2
  const lo = YARD_MIN + 1.2 // module origin on the inner face, 1.2 m inside the edge, facing the arena
  const hi = YARD_MAX - 1.2
  const edges: { yaw: number; at: (k: number) => Vector3; box: [Vector3, Vector3] }[] = [
    {
      yaw: 0,
      at: (k) => Vector3.create(k, 0, lo),
      box: [Vector3.create(mid, 9, lo - 0.6), Vector3.create(len, 18, 1.2)]
    },
    {
      yaw: 180,
      at: (k) => Vector3.create(k, 0, hi),
      box: [Vector3.create(mid, 9, hi + 0.6), Vector3.create(len, 18, 1.2)]
    },
    {
      yaw: 90,
      at: (k) => Vector3.create(lo, 0, k),
      box: [Vector3.create(lo - 0.6, 9, mid), Vector3.create(1.2, 18, len)]
    },
    {
      yaw: 270,
      at: (k) => Vector3.create(hi, 0, k),
      box: [Vector3.create(hi + 0.6, 9, mid), Vector3.create(1.2, 18, len)]
    }
  ]
  for (const e of edges) {
    for (let i = 0; i < WALL_MODULES; i++) {
      const w = prop('yard_wall', e.at(YARD_MIN + step * (i + 0.5)), e.yaw)
      Transform.getMutable(w).scale = Vector3.create(step / 12, WALL_TALL, 1)
    }
    part(e.box[0], e.box[1], COLOR.metal, { hidden: true })
  }
  // Cooling stacks in the yard corners (footprint 4.4 m, 19.2 m tall) give the skyline its machine silhouette.
  for (const [x, z] of [
    [-20, -20],
    [68, -20],
    [-20, 68],
    [68, 68]
  ]) {
    prop('skyline_tower', Vector3.create(x, 0, z))
    part(Vector3.create(x, 9.6, z), Vector3.create(4.4, 19.2, 4.4), COLOR.metal, { hidden: true })
  }
  // "So did the others": dead titans half sunk into the yard, near the arena and out in the wider yard.
  wreck('wreck_head', Vector3.create(-2.5, -1.6, 50), Quaternion.fromEulerDegrees(18, 140, -12))
  wreck('wreck_forearm_l', Vector3.create(50, 0.6, 2), Quaternion.fromEulerDegrees(0, -35, 82))
  wreck('wreck_thigh_r', Vector3.create(-3, 0.5, -1.5), Quaternion.fromEulerDegrees(0, 25, 78))
  wreck('wreck_head', Vector3.create(62, -2.2, 52), Quaternion.fromEulerDegrees(-14, 230, 20))
  wreck('wreck_forearm_l', Vector3.create(-12, 0.6, 46), Quaternion.fromEulerDegrees(0, 60, 84))
  wreck('wreck_thigh_r', Vector3.create(58, 0.5, -6), Quaternion.fromEulerDegrees(0, -70, 80))
  wreck('wreck_head', Vector3.create(-14, -2, -8), Quaternion.fromEulerDegrees(10, 40, -16))
}

function wreck(src: string, pos: Vector3, rot: Quaternion): void {
  const e = prop(src, pos, 0, true)
  Transform.getMutable(e).rotation = rot
}

// Boss-fight mood (owner 2026-11-28): storm over a foundry. Bruised slate sky, ember horizon, heavy fast clouds,
// a low red-orange sun and warm haze that swallows the yard walls. Ambient stays ~0.2+ so the dark titan still reads.
// Desktop only: mobile and Bevy keep the default sky, so nothing here is gameplay-critical.
const flat = (r: number, g: number, b: number): ColorGradient => ({ keys: [{ time: 0, color: Color4.create(r, g, b, 1) }] })

function stormSky(): void {
  Skybox.createOrReplace(engine.RootEntity, {
    skyColors: {
      zenith: flat(0.2, 0.2, 0.26),
      horizon: flat(0.62, 0.32, 0.2),
      nadir: flat(0.22, 0.16, 0.14),
      rim: flat(1.6, 0.5, 0.18)
    },
    clouds: { opacity: 1, speed: 0.06, color: flat(0.1, 0.08, 0.09) },
    stars: { brightness: 0 }
  })
  // Behind the titan (light travels toward -z), low, so its silhouette faces the player at the gate.
  Sun.createOrReplace(engine.RootEntity, {
    color: flat(1, 0.55, 0.32),
    intensity: 0.85,
    direction: Vector3.create(0.3, -0.45, -1)
  })
  EnvironmentFog.createOrReplace(engine.RootEntity, { color: flat(0.42, 0.25, 0.18), density: 0.011 })
}

export function buildArena(): ArenaRefs {
  // Fixed late-afternoon sky (15:30): the dark titan reads badly at night (review item 5).
  SkyboxTime.createOrReplace(engine.RootEntity, { fixedTime: 15.5 * 3600 })
  stormSky()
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
  const beacon = part(Vector3.create(FOOT_SAFE_POS.x, 15, FOOT_SAFE_POS.z), Vector3.create(1.4, 30, 1.4), COLOR.guide, {
    shape: 'cylinder',
    emissive: 1.5,
    alpha: 0.35
  })
  show(beacon, false)

  // Spawn platform and gate (arena edge at z = -6). Gate pillars at x +-3.6, plinths 2.2 x 2.4, 9.4 m tall incl. beam.
  const gz = c.z - ARENA_RADIUS_M + 0.5
  part(Vector3.create(24, 0.5, gz - 3.5), Vector3.create(8, 1, 4), COLOR.metal, { collider: true })
  prop('arena_gate', Vector3.create(24, 0, gz))
  for (const dx of [-3.6, 3.6])
    part(Vector3.create(24 + dx, 4.7, gz), Vector3.create(2.2, 9.4, 2.4), COLOR.metal, { hidden: true })

  // Rim: 12 segments of 30 degrees around the centre; segment 6 (facing -z) is where the gate stands.
  const rimK = ARENA_RADIUS_M / 18 // arena_rim.glb inner radius is 18 m
  for (let i = 0; i < 12; i++) {
    if (i === 6) continue
    const rim = prop('arena_rim', Vector3.create(c.x, 0, c.z), i * 30, true)
    Transform.getMutable(rim).scale = Vector3.create(rimK, 1, rimK)
  }
  // One skyline prop, back-right corner outside the rim (footprint 4.4 m, 19.2 m tall); more stand in the yard.
  prop('skyline_tower', Vector3.create(51, 0, 51))
  part(Vector3.create(51, 9.6, 51), Vector3.create(4.4, 19.2, 4.4), COLOR.metal, { hidden: true })

  // Pylon model (5.6 m, base radius 1.4); the cap sphere above its crystal shows the charge state.
  const pylonModels: Entity[] = []
  const pylons = PYLON_LAYOUTS[0].map((p) => {
    const root = engine.addEntity()
    Transform.create(root, { position: Vector3.create(p.x, 0, p.z) })
    const model = prop('arena_pylon', Vector3.Zero())
    Transform.getMutable(model).parent = root
    pylonModels.push(model)
    part(Vector3.create(0, 2.8, 0), Vector3.create(2.4, 5.6, 2.4), COLOR.metal, {
      shape: 'cylinder',
      hidden: true,
      parent: root
    })
    return root
  })
  const pylonCaps = pylons.map((root) =>
    part(Vector3.create(0, 6.3, 0), Vector3.create(0.7, 0.7, 0.7), COLOR.white, { shape: 'sphere', parent: root })
  )
  const rd = PYLON_RANGE_M * 2
  const pylonRings = pylons.map((root) =>
    part(Vector3.create(0, 0.05, 0), Vector3.create(rd, 0.02, rd), COLOR.cyan, {
      shape: 'cylinder',
      emissive: 0.5,
      alpha: 0.18,
      parent: root
    })
  )
  const pylonArcs = pylons.map((root) =>
    Array.from({ length: ARCS_PER_PYLON }, () => {
      const e = part(Vector3.Zero(), Vector3.One(), COLOR.power, { emissive: 1.1, parent: root })
      show(e, false)
      return e
    })
  )
  // Conduit from each pylon to the titan's socket ring, so the pylon-shield link reads on the floor.
  const conduits = PYLON_LAYOUTS[0].map((p) => {
    const e = part(Vector3.Zero(), Vector3.One(), COLOR.cyan, { emissive: 0.4 })
    placeConduit(e, p)
    return e
  })
  buildYard()
  pylonModels.forEach((m) => setPylonPower(m, 0, false))
  return { floor, safeRing, beacon, pylons, pylonModels, pylonArcs, pylonCaps, pylonRings, conduits }
}
