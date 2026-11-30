import {
  Billboard,
  TextShape,
  BillboardMode,
  EasingFunction,
  engine,
  Entity,
  Material,
  MeshRenderer,
  ParticleSystem,
  PBParticleSystem,
  PBParticleSystem_BlendMode,
  PBParticleSystem_SimulationSpace,
  Transform,
  Tween,
  VisibilityComponent
} from '@dcl/sdk/ecs'
import { Color3, Color4, Quaternion, Vector3 } from '@dcl/sdk/math'
import type { Vec3 } from '../logic/types.ts'
import {
  ARENA_CENTER,
  ARM_JET_ZONES,
  RAIN_COUNT,
  RAIN_RADIUS_M,
  SLAM_RADIUS_M,
  SLAP_POS,
  SLAP_RADIUS_M,
  ARM_ZONE,
  CHECKPOINT_POS,
  STEAM_ZONES,
  WALL_HEIGHT_M
} from '../logic/constants.ts'
import { COLOR, part, show } from './arena.ts'

const RING_SEGMENTS = 36

export interface EffectRefs {
  ring: Entity[]
  slam: Entity
  steam: Entity[] // particle emitter on each vent: steam bursts, then black smoke once it is broken
  jets: Entity[] // particle emitter at each forearm steam jet
  dust: Entity // one-shot dust and sparks where scrap or a hand lands
  aura: Entity // embers around the floating head core in the final; smoke and embers once it is dead
  coreDmg: Entity // smoke and embers pouring from the dead chest core
  ventGuide: Entity[] // per vent: yellow column on its plate plus a floating 'HOLD E' sign (child)
  bolts: Entity[] // yellow electric bolts crawling over a dead core: 0-3 chest, 4-7 head
  jetWarn: Entity[] // red glow at each jet base during its telegraph
  slap: Entity // red circle on the climb while a slap is telegraphed
  rain: Entity[] // red circles where debris will land
  chunks: Entity[] // falling scrap (slam + rain)
  bursts: Entity[] // flat flash on the floor where something lands
  wall: Entity[] // energy wall segments behind the shockwave
  gap: Entity // pivot at the arena centre, turned to face the wall gap
  gapEdges: Entity[] // two cyan lines on the floor bounding the gap
  gapFill: Entity[] // faint cyan strips inside the gap
  armZone: Entity // red floor marker on the back deck while the arm sweep is coming
  safeSpot: Entity // cyan disc on the shoulder pad: out of the sweep
  steamWarn: Entity[] // red floor marker on each vent plate before a burst
  target: Entity // inverted amber triangle over the core the player should shoot
  blade: Entity // the arm sweep: a red-hot bar crossing the back deck
}

const WALL_SEGMENTS = 60
const GAP_FROM_M = 9 // gap marker runs from the titan's feet to the rim
const GAP_TO_M = 30

// Falling scrap: visual only, the hit test is in src/logic. FALL_MS is how long a chunk drops before it lands.
export const FALL_MS = 550
const DROP_Y = 26 // above the landing spot (heights below are relative to the spot: the final smash lands on the deck)
const SPARK_MS = 320
const LIE_MS = 1100

export function buildEffects(): EffectRefs {
  const ring = Array.from({ length: RING_SEGMENTS }, () => {
    const e = part(Vector3.create(ARENA_CENTER.x, 0.15, ARENA_CENTER.z), Vector3.One(), COLOR.red, { emissive: 2 })
    show(e, false)
    return e
  })
  const d = SLAM_RADIUS_M * 2
  const slam = part(Vector3.Zero(), Vector3.create(d, 0.04, d), COLOR.red, {
    shape: 'cylinder',
    emissive: 1,
    alpha: 0.6
  })
  show(slam, false)
  // Steam and jets: upward cones at the base of each hazard zone, sized so the plume fills the zone's height.
  const steam = STEAM_ZONES.map((z) => emitter(z, STEAM))
  const jets = ARM_JET_ZONES.map((z) => emitter(z, JET))
  const box = (z: { min: Vec3; max: Vec3 }, hex: string, alpha: number, emissive = 0, thin = false) => {
    const e = part(
      Vector3.create((z.min.x + z.max.x) / 2, thin ? z.min.y + 0.05 : (z.min.y + z.max.y) / 2, (z.min.z + z.max.z) / 2),
      Vector3.create(z.max.x - z.min.x, thin ? 0.08 : z.max.y - z.min.y, z.max.z - z.min.z),
      hex,
      { alpha, emissive }
    )
    show(e, false)
    return e
  }
  // Warnings are full-height red columns: a flat marker at the zone's min y sat under the ramp and was never seen.
  const jetWarn = ARM_JET_ZONES.map((z) => box(z, COLOR.red, 0.35, 1))
  const sd = SLAP_RADIUS_M * 2
  const slap = part(Vector3.create(SLAP_POS.x, SLAP_POS.y + 0.1, SLAP_POS.z), Vector3.create(sd, 0.04, sd), COLOR.red, {
    shape: 'cylinder',
    emissive: 1,
    alpha: 0.6
  })
  show(slap, false)
  const rd = RAIN_RADIUS_M * 2
  const rain = Array.from({ length: RAIN_COUNT }, () => {
    const m = part(Vector3.Zero(), Vector3.create(rd, 0.04, rd), COLOR.red, {
      shape: 'cylinder',
      emissive: 1,
      alpha: 0.6
    })
    show(m, false)
    return m
  })
  // shortcut: primitive scrap blocks (dark steel with a dead-red glow), swap for a Blender debris GLB if time allows.
  const chunks = Array.from({ length: RAIN_COUNT + 2 }, () => {
    // Red-hot scrap: dark steel on the dark titan did not read, a dull glow does (owner 2026-11-28).
    const c = part(Vector3.Zero(), Vector3.One(), COLOR.red, { emissive: 0.5 })
    const strip = part(Vector3.create(0, 0.52, 0), Vector3.create(1.02, 0.08, 0.3), COLOR.white, {
      emissive: 1.5,
      parent: c
    })
    VisibilityComponent.deleteFrom(strip)
    showTree(c, false)
    return c
  })
  const bursts = Array.from({ length: RAIN_COUNT + 2 }, () => {
    const b = part(Vector3.Zero(), Vector3.One(), COLOR.white, { shape: 'cylinder', emissive: 4, alpha: 0.7 })
    show(b, false)
    return b
  })
  const wall = Array.from({ length: WALL_SEGMENTS }, () => {
    const w = part(Vector3.Zero(), Vector3.One(), COLOR.red, { emissive: 1, alpha: 0.45 }) // glow 3 / alpha 0.75 whited out the view as it passed the camera
    show(w, false)
    return w
  })
  const gap = engine.addEntity()
  Transform.create(gap, { position: Vector3.create(ARENA_CENTER.x, 0, ARENA_CENTER.z) })
  const strip = (emissive: number, alpha: number) =>
    part(Vector3.Zero(), Vector3.One(), COLOR.cyan, { emissive, alpha, parent: gap })
  const gapEdges = [strip(3, 0.9), strip(3, 0.9)]
  const gapFill = Array.from({ length: 5 }, () => strip(1, 0.25))
  VisibilityComponent.createOrReplace(gap, { visible: false, propagateToChildren: true })
  // On the deck surface (top y 17); ARM_ZONE.min.y is under it.
  const armZone = part(
    Vector3.create((ARM_ZONE.min.x + ARM_ZONE.max.x) / 2, 17.05, (ARM_ZONE.min.z + ARM_ZONE.max.z) / 2),
    Vector3.create(ARM_ZONE.max.x - ARM_ZONE.min.x, 0.04, ARM_ZONE.max.z - ARM_ZONE.min.z),
    COLOR.red,
    { emissive: 1, alpha: 0.45 }
  )
  show(armZone, false)
  const sp = CHECKPOINT_POS.shoulder
  const safeSpot = part(Vector3.create(sp.x, sp.y - 0.12, sp.z), Vector3.create(2.4, 0.03, 2.4), COLOR.cyan, {
    shape: 'cylinder',
    emissive: 2,
    alpha: 0.5
  })
  show(safeSpot, false)
  const steamWarn = STEAM_ZONES.map((z) => box(z, COLOR.red, 0.35, 1))
  // Unlit, so it reads the same in any light and never blooms; faces the camera on Y only.
  const target = engine.addEntity()
  Transform.create(target, { scale: Vector3.create(3, 3, 3) }) // readable from the pylons, ~20 m out
  MeshRenderer.setPlane(target)
  Material.setBasicMaterial(target, {
    texture: Material.Texture.Common({ src: 'images/target_marker.png' }),
    alphaTexture: Material.Texture.Common({ src: 'images/target_marker.png' }), // without it the clear pixels draw dark
    alphaTest: 0.5,
    diffuseColor: Color4.White(),
    castShadows: false
  })
  Billboard.create(target, { billboardMode: BillboardMode.BM_Y })
  show(target, false)
  const bz = ARM_ZONE
  const blade = part(
    Vector3.create(bz.max.x, bz.min.y + 1.2, (bz.min.z + bz.max.z) / 2),
    Vector3.create(0.5, 2.4, bz.max.z - bz.min.z),
    COLOR.red,
    { emissive: 1, alpha: 0.95 } // emissive 1: brighter blooms to pale pink and reads as fog
  )
  show(blade, false)
  const dust = engine.addEntity()
  Transform.create(dust, { position: Vector3.create(ARENA_CENTER.x, -5, ARENA_CENTER.z) })
  ParticleSystem.create(dust, DUST)
  const aura = engine.addEntity()
  Transform.create(aura, { position: Vector3.create(ARENA_CENTER.x, -5, ARENA_CENTER.z) })
  ParticleSystem.create(aura, AURA)
  const coreDmg = engine.addEntity()
  Transform.create(coreDmg, { position: Vector3.create(ARENA_CENTER.x, -5, ARENA_CENTER.z) })
  ParticleSystem.create(coreDmg, { ...CORE_DMG, active: false })
  // Vent markers (owner 2026-11-30: say what to do there): a yellow column on each plate and 'HOLD E' above it.
  const ventGuide = STEAM_ZONES.map((z) => {
    const c = part(
      Vector3.create((z.min.x + z.max.x) / 2, 21, (z.min.z + z.max.z) / 2),
      Vector3.create(0.9, 8, 0.9),
      COLOR.guide,
      { shape: 'cylinder', emissive: 1.5, alpha: 0.35 }
    )
    const sign = engine.addEntity()
    Transform.create(sign, { position: Vector3.create((z.min.x + z.max.x) / 2, 20.6, (z.min.z + z.max.z) / 2) })
    TextShape.create(sign, {
      text: 'HOLD E',
      fontSize: 5,
      textColor: Color4.create(1, 0.82, 0.25, 1),
      outlineWidth: 0.25,
      outlineColor: Color3.create(0, 0, 0)
    })
    Billboard.create(sign, { billboardMode: BillboardMode.BM_Y })
    VisibilityComponent.createOrReplace(c, { visible: false })
    VisibilityComponent.createOrReplace(sign, { visible: false })
    return [c, sign]
  }).flat()
  const bolts = Array.from({ length: 8 }, () => {
    const b = part(Vector3.Zero(), Vector3.One(), COLOR.white, { emissive: 8 }) // electric white; amber read as embers
    show(b, false)
    return b
  })
  return {
    ring,
    slam,
    steam,
    jets,
    jetWarn,
    slap,
    rain,
    chunks,
    bursts,
    wall,
    gap,
    gapEdges,
    gapFill,
    armZone,
    safeSpot,
    steamWarn,
    target,
    blade,
    dust,
    aura,
    coreDmg,
    ventGuide,
    bolts
  }
}

// --- Particles. Budget (particle-system skill): 9 emitters with the overload blast,
// maxParticles 2*120 + 3*90 + 120 + 90 + 80 (core damage) + 200 (blast) = 1000.
const PUFF = { src: 'images/puff.png' }
const UP = Quaternion.fromEulerDegrees(-90, 0, 0) // cone emits along local +Z; this turns it to +Y
const rgba = (r: number, g: number, b: number, a: number) => Color4.create(r, g, b, a)
const STEAM: PBParticleSystem = {
  active: false,
  rate: 90,
  maxParticles: 120,
  lifetime: 1.1,
  gravity: -0.15,
  initialSize: { start: 0.6, end: 1.0 },
  sizeOverTime: { start: 1, end: 2.6 },
  initialVelocitySpeed: { start: 3, end: 4.5 },
  initialColor: { start: rgba(1, 1, 1, 0.85), end: rgba(0.85, 0.9, 0.95, 0.85) },
  colorOverTime: { start: rgba(1, 1, 1, 1), end: rgba(1, 1, 1, 0) },
  texture: PUFF,
  blendMode: PBParticleSystem_BlendMode.PSB_ALPHA,
  shape: ParticleSystem.Shape.Cone({ angle: 12, radius: 0.9 }),
  simulationSpace: PBParticleSystem_SimulationSpace.PSS_WORLD
}
const JET: PBParticleSystem = {
  ...STEAM,
  maxParticles: 90,
  rate: 75,
  lifetime: 1,
  initialVelocitySpeed: { start: 4, end: 5 }
}
// A broken vent smokes black for the rest of the fight.
const SMOKE: PBParticleSystem = {
  ...STEAM,
  active: true,
  rate: 18,
  lifetime: 4,
  gravity: -0.05,
  initialSize: { start: 1, end: 1.6 },
  sizeOverTime: { start: 1, end: 3.4 },
  initialVelocitySpeed: { start: 0.8, end: 1.4 },
  additionalForce: Vector3.create(0.3, 0, 0.15),
  // Mid grey, not black: black smoke vanished against the dark titan and the arena wall (Explorer check 11-29).
  initialColor: { start: rgba(0.32, 0.3, 0.28, 0.7), end: rgba(0.45, 0.42, 0.4, 0.7) },
  colorOverTime: { start: rgba(1, 1, 1, 1), end: rgba(1, 1, 1, 0) }
}
const DUST: PBParticleSystem = {
  active: false,
  rate: 800,
  maxParticles: 120,
  lifetime: 0.9,
  gravity: 0.5,
  initialSize: { start: 0.5, end: 1.1 },
  sizeOverTime: { start: 1, end: 2.5 },
  initialVelocitySpeed: { start: 2.5, end: 6 },
  initialColor: { start: rgba(1, 0.55, 0.2, 1), end: rgba(0.45, 0.4, 0.36, 0.9) },
  colorOverTime: { start: rgba(1, 1, 1, 1), end: rgba(1, 1, 1, 0) },
  texture: PUFF,
  blendMode: PBParticleSystem_BlendMode.PSB_ALPHA,
  shape: ParticleSystem.Shape.Sphere({ radius: 0.8 }),
  simulationSpace: PBParticleSystem_SimulationSpace.PSS_WORLD
}
const AURA: PBParticleSystem = {
  active: false,
  rate: 65,
  maxParticles: 90,
  lifetime: 1.3,
  gravity: -0.25,
  initialSize: { start: 0.45, end: 0.85 },
  sizeOverTime: { start: 1, end: 0 },
  initialVelocitySpeed: { start: 0.3, end: 0.9 },
  initialColor: { start: rgba(1, 0.25, 0.1, 1), end: rgba(1, 0.6, 0.2, 1) },
  colorOverTime: { start: rgba(1, 1, 1, 1), end: rgba(1, 1, 1, 0) },
  texture: PUFF,
  blendMode: PBParticleSystem_BlendMode.PSB_ADD,
  shape: ParticleSystem.Shape.Sphere({ radius: 1.4 }),
  simulationSpace: PBParticleSystem_SimulationSpace.PSS_WORLD
}

// A dead core (owner 2026-11-30): grey smoke with orange embers mixed in, drifting up and away.
const CORE_DMG: PBParticleSystem = {
  active: true,
  rate: 30,
  maxParticles: 80,
  lifetime: 2.6,
  gravity: -0.12,
  initialSize: { start: 0.5, end: 1.2 },
  sizeOverTime: { start: 1, end: 3 },
  initialVelocitySpeed: { start: 0.4, end: 1.4 },
  additionalForce: Vector3.create(0.25, 0.2, 0.1),
  initialColor: { start: rgba(0.32, 0.3, 0.28, 0.75), end: rgba(1, 0.45, 0.1, 1) },
  colorOverTime: { start: rgba(1, 1, 1, 1), end: rgba(1, 1, 1, 0) },
  texture: PUFF,
  blendMode: PBParticleSystem_BlendMode.PSB_ALPHA,
  shape: ParticleSystem.Shape.Sphere({ radius: 0.7 }),
  simulationSpace: PBParticleSystem_SimulationSpace.PSS_WORLD
}
// Relay charging: cyan sparks streaming up off the relay, rate ramped with the charge.
const CHARGE: PBParticleSystem = {
  active: true,
  rate: 40,
  maxParticles: 90,
  lifetime: 0.9,
  gravity: -0.6,
  initialSize: { start: 0.15, end: 0.35 },
  sizeOverTime: { start: 1, end: 0 },
  initialVelocitySpeed: { start: 2, end: 5 },
  initialColor: { start: rgba(1, 0.85, 0.25, 1), end: rgba(1, 1, 0.85, 1) },
  colorOverTime: { start: rgba(1, 1, 1, 1), end: rgba(1, 0.82, 0.25, 0) },
  texture: PUFF,
  blendMode: PBParticleSystem_BlendMode.PSB_ADD,
  shape: ParticleSystem.Shape.Cone({ angle: 25, radius: 2.2 }),
  simulationSpace: PBParticleSystem_SimulationSpace.PSS_WORLD
}

function emitter(z: { min: Vec3; max: Vec3 }, ps: PBParticleSystem): Entity {
  const e = engine.addEntity()
  Transform.create(e, {
    position: Vector3.create((z.min.x + z.max.x) / 2, z.min.y + 0.4, (z.min.z + z.max.z) / 2),
    rotation: UP
  })
  ParticleSystem.create(e, ps)
  return e
}

function emit(e: Entity, on: boolean): void {
  if (ParticleSystem.get(e).active !== on) ParticleSystem.getMutable(e).active = on
}

// Each vent emitter is off, steaming, or (once its vent is broken) smoking.
const ventMode: ('off' | 'steam' | 'smoke')[] = ['off', 'off']
function ventFx(fx: EffectRefs, i: number, mode: 'off' | 'steam' | 'smoke'): void {
  if (ventMode[i] === mode) return
  if (mode === 'smoke' || ventMode[i] === 'smoke')
    ParticleSystem.createOrReplace(fx.steam[i], mode === 'smoke' ? SMOKE : STEAM)
  ventMode[i] = mode
  emit(fx.steam[i], mode !== 'off')
}

export function setVentSmoke(fx: EffectRefs, i: number, on: boolean): void {
  ventFx(fx, i, on ? 'smoke' : 'off')
}

// A short puff of dust and sparks at `at` (world-space particles, so the next puff can move the emitter at once).
export function dustAt(fx: EffectRefs, at: Vec3, later: (ms: number, fn: () => void) => void): void {
  Transform.getMutable(fx.dust).position = Vector3.create(at.x, at.y + 0.4, at.z)
  emit(fx.dust, true)
  later(180, () => emit(fx.dust, false))
}

// Embers around the head core (null = off). Called every frame to follow the bobbing core.
// `dead`: the head core is destroyed; the aura emitter turns into its smoke and embers.
let auraDead = false
export function setAura(fx: EffectRefs, at: Vec3 | null, dead = false): void {
  if (dead !== auraDead) {
    ParticleSystem.createOrReplace(fx.aura, { ...(dead ? CORE_DMG : AURA), active: false })
    auraDead = dead
  }
  emit(fx.aura, at !== null)
  if (at) Transform.getMutable(fx.aura).position = Vector3.create(at.x, at.y, at.z)
}

// Smoke from the dead chest core (null = off). Called every frame: the core rides the titan's pose.
// Vent markers on: per vent (column and sign together).
let ventGuideKey = ''
export function setVentGuide(fx: EffectRefs, on: boolean[]): void {
  if (on.join() === ventGuideKey) return
  ventGuideKey = on.join()
  on.forEach((v, i) => {
    show(fx.ventGuide[2 * i], v)
    show(fx.ventGuide[2 * i + 1], v)
  })
}

export function setCoreDamage(fx: EffectRefs, at: Vec3 | null): void {
  emit(fx.coreDmg, at !== null)
  if (at) Transform.getMutable(fx.coreDmg).position = Vector3.create(at.x, at.y, at.z)
}

// Electric bolts over a dead core: set 0 = chest (bolts 0-3), set 1 = head (4-7). Re-thrown each call.
export function crawlBolts(fx: EffectRefs, set: number, at: Vec3 | null): void {
  for (let k = 0; k < 4; k++) {
    const b = fx.bolts[set * 4 + k]
    show(b, at !== null && Math.random() < 0.7) // flicker
    if (!at) continue
    const t = Transform.getMutable(b)
    // On the shell just outside the core (the chest cap is 1.2 m in radius), so the bolts are never buried.
    const d = Vector3.normalize(Vector3.create(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5))
    t.position = Vector3.add(Vector3.create(at.x, at.y, at.z), Vector3.scale(d, 1.15 + Math.random() * 0.6))
    t.rotation = Quaternion.fromEulerDegrees(Math.random() * 180, Math.random() * 360, Math.random() * 180)
    t.scale = Vector3.create(0.09, 0.09, 0.6 + Math.random() * 1.4)
  }
}

// Relay charge sparks on jet emitter 0 (the jets are idle in the overload). null stops them; charge01 ramps the rate.
let chargeHome: Vector3 | null = null
export function setChargeSparks(fx: EffectRefs, at: Vec3 | null, charge01: number): void {
  const e = fx.jets[0]
  if (at === null) {
    if (chargeHome === null) return
    ParticleSystem.createOrReplace(e, JET)
    Transform.getMutable(e).position = chargeHome
    chargeHome = null
    return
  }
  if (chargeHome === null) {
    chargeHome = Vector3.clone(Transform.get(e).position)
    ParticleSystem.createOrReplace(e, CHARGE)
  }
  Transform.getMutable(e).position = Vector3.create(at.x, at.y + 0.1, at.z)
  ParticleSystem.getMutable(e).rate = 30 + 170 * Math.min(1, charge01)
}

// Shockwave as a circle of segments; the hit band is its edge, so a filled disc would mislead.
let ringShown = false
export function setRing(fx: EffectRefs, radius: number | null): void {
  const visible = radius !== null && radius > 0.2
  if (!visible && !ringShown) return
  const toggle = visible !== ringShown
  ringShown = visible
  fx.ring.forEach((e, i) => {
    if (toggle) show(e, visible)
    if (!visible) return
    const a = (i / RING_SEGMENTS) * Math.PI * 2
    const t = Transform.getMutable(e)
    t.position = Vector3.create(ARENA_CENTER.x + radius * Math.sin(a), 0.3, ARENA_CENTER.z + radius * Math.cos(a))
    t.rotation = Quaternion.fromEulerDegrees(0, (a * 180) / Math.PI, 0)
    t.scale = Vector3.create(Math.max(0.3, (2 * Math.PI * radius) / RING_SEGMENTS), 0.6, 0.3)
  })
}

export function setSlam(fx: EffectRefs, at: Vec3 | null): void {
  show(fx.slam, at !== null)
  if (at) Transform.getMutable(fx.slam).position = Vector3.create(at.x, 0.06, at.z)
}

export function setSteam(fx: EffectRefs, on: boolean[]): void {
  on.forEach((o, i) => ventMode[i] !== 'smoke' && ventFx(fx, i, o ? 'steam' : 'off'))
}

export function setJet(fx: EffectRefs, i: number, state: 'warn' | 'on' | 'off'): void {
  show(fx.jetWarn[i], state === 'warn')
  emit(fx.jets[i], state === 'on')
}

// Red circle on the climb where the next slap lands; it shrinks to the hit size over `ms`, so the circle closing
// is the countdown. null hides it.
export function setSlapMark(fx: EffectRefs, at: Vec3 | null, ms = 0): void {
  show(fx.slap, at !== null)
  if (!at) return
  Transform.getMutable(fx.slap).position = Vector3.create(at.x, at.y + 0.1, at.z)
  const d = SLAP_RADIUS_M * 2
  if (ms > 0)
    Tween.setScale(
      fx.slap,
      Vector3.create(d * 2.2, 0.04, d * 2.2),
      Vector3.create(d, 0.04, d),
      ms,
      EasingFunction.EF_LINEAR
    )
}

// Arm sweep warning: red over the back deck plus the cyan safe spot on the shoulder pad.
export function setArmWarn(fx: EffectRefs, on: boolean): void {
  show(fx.armZone, on)
  show(fx.safeSpot, on)
}

export function setSteamWarn(fx: EffectRefs, on: boolean[]): void {
  fx.steamWarn.forEach((e, i) => show(e, on[i]))
}

export function setRain(fx: EffectRefs, at: Vec3[]): void {
  fx.rain.forEach((m, i) => {
    show(m, i < at.length)
    if (i < at.length) Transform.getMutable(m).position = Vector3.create(at[i].x, 0.07, at[i].z)
  })
}

let nextChunk = 0
// A scrap block of `size` m drops from the sky onto `at`, landing in FALL_MS. Returns the chunk so impact() can bury it.
export function dropChunk(fx: EffectRefs, at: Vec3, size: number): Entity {
  const i = nextChunk++ % fx.chunks.length
  const c = fx.chunks[i]
  const t = Transform.getMutable(c)
  t.scale = Vector3.create(size, size * 0.7, size)
  t.rotation = Quaternion.fromEulerDegrees(((i * 29) % 30) - 15, (i * 67) % 360, ((i * 13) % 24) - 12)
  showTree(c, true)
  Tween.setMove(
    c,
    Vector3.create(at.x, at.y + DROP_Y, at.z),
    Vector3.create(at.x, at.y + size * 0.35, at.z),
    FALL_MS,
    EasingFunction.EF_EASEINQUAD
  )
  return c
}

let nextBurst = 0
// Landing: a bright disc flashes out to `radius`, and the chunk (if any) lies there a moment, then sinks away.
export function impact(
  fx: EffectRefs,
  at: Vec3,
  radius: number,
  c: Entity | undefined,
  later: (ms: number, fn: () => void) => void
): void {
  const b = fx.bursts[nextBurst++ % fx.bursts.length]
  Transform.getMutable(b).position = Vector3.create(at.x, at.y + 0.1, at.z)
  show(b, true)
  dustAt(fx, at, later)
  const from = Vector3.create(0.5, 0.05, 0.5)
  Tween.setScale(b, from, Vector3.create(radius * 2.4, 0.05, radius * 2.4), SPARK_MS, EasingFunction.EF_EASEOUTQUAD)
  later(SPARK_MS, () => show(b, false))
  if (!c) return
  const lie = Vector3.create(at.x, at.y + Transform.get(c).scale.x * 0.35, at.z)
  later(LIE_MS, () => Tween.setMove(c, lie, Vector3.create(at.x, at.y - 2, at.z), 600, EasingFunction.EF_EASEINQUAD))
  later(LIE_MS + 600, () => showTree(c, false))
}

// Hide every falling chunk, burst and rain mark (attack cancelled, reset).
export function clearDebris(fx: EffectRefs): void {
  fx.chunks.forEach((c) => {
    if (Tween.has(c)) Tween.deleteFrom(c)
    showTree(c, false)
  })
  fx.bursts.forEach((b) => show(b, false))
  setRain(fx, [])
}

function showTree(e: Entity, visible: boolean): void {
  VisibilityComponent.createOrReplace(e, { visible, propagateToChildren: true })
}

// Bearing (0 = toward -z, 90 = +x) to a floor point at radius r.
const around = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180
  return Vector3.create(ARENA_CENTER.x + r * Math.sin(a), 0, ARENA_CENTER.z - r * Math.cos(a))
}

// Energy wall at `radius` with a gap of `widthDeg` centred on `gapDeg`; null hides it.
let wallShown = false
export function setWall(fx: EffectRefs, radius: number | null, gapDeg: number, widthDeg: number): void {
  if (radius === null) {
    if (wallShown) fx.wall.forEach((w) => show(w, false))
    wallShown = false
    return
  }
  wallShown = true
  const seg = 360 / WALL_SEGMENTS
  fx.wall.forEach((w, i) => {
    const deg = i * seg
    const off = Math.abs(((deg - gapDeg + 540) % 360) - 180)
    const inGap = off < widthDeg / 2
    show(w, !inGap)
    if (inGap) return
    const t = Transform.getMutable(w)
    const p = around(deg, radius)
    t.position = Vector3.create(p.x, WALL_HEIGHT_M / 2, p.z)
    t.rotation = Quaternion.fromEulerDegrees(0, -deg, 0) // local +x along the tangent
    t.scale = Vector3.create(Math.max(0.3, (2 * Math.PI * radius) / WALL_SEGMENTS), WALL_HEIGHT_M, 0.25)
  })
}

// Cyan wedge on the floor marking the wall gap (the only way through); null hides it.
let gapKey = ''
export function setGap(fx: EffectRefs, gapDeg: number | null, widthDeg: number): void {
  const key = gapDeg === null ? '' : `${gapDeg.toFixed(1)}:${widthDeg}`
  if (key === gapKey) return
  gapKey = key
  VisibilityComponent.createOrReplace(fx.gap, { visible: gapDeg !== null, propagateToChildren: true })
  if (gapDeg === null) return
  // Children lie along the pivot's local +z; yaw 180 - gapDeg turns local +z to the gap bearing.
  Transform.getMutable(fx.gap).rotation = Quaternion.fromEulerDegrees(0, 180 - gapDeg, 0)
  const len = GAP_TO_M - GAP_FROM_M
  const mid = (GAP_FROM_M + GAP_TO_M) / 2
  const place = (e: Entity, deg: number, width: number) => {
    const a = (deg * Math.PI) / 180
    const t = Transform.getMutable(e)
    t.position = Vector3.create(mid * Math.sin(a), 0.07, mid * Math.cos(a))
    t.rotation = Quaternion.fromEulerDegrees(0, deg, 0)
    t.scale = Vector3.create(width, 0.03, len)
  }
  const half = widthDeg / 2
  place(fx.gapEdges[0], -half, 0.4)
  place(fx.gapEdges[1], half, 0.4)
  fx.gapFill.forEach((f, i) => place(f, -half + ((i + 0.5) * widthDeg) / fx.gapFill.length, 1.2))
}

// "Shoot here": the triangle hovers just above `core` and bobs gently; null hides it.
let targetShown = false
export function setTarget(fx: EffectRefs, core: Vector3 | null, above: number, ahead: number, nowMs: number): void {
  if (core === null) {
    if (targetShown) show(fx.target, false)
    targetShown = false
    return
  }
  if (!targetShown) show(fx.target, true)
  targetShown = true
  const bob = 0.3 * Math.sin(nowMs / 260)
  Transform.getMutable(fx.target).position = Vector3.create(core.x, core.y + above + bob, core.z - ahead)
}

// The sweep blade at world x (null hides it). Driven from the logic every frame, so what you see is what hits.
let bladeShown = false
export function setBlade(fx: EffectRefs, x: number | null): void {
  if (x === null) {
    if (bladeShown) show(fx.blade, false)
    bladeShown = false
    return
  }
  if (!bladeShown) show(fx.blade, true)
  bladeShown = true
  const t = Transform.getMutable(fx.blade)
  t.position = Vector3.create(x, t.position.y, t.position.z)
}
