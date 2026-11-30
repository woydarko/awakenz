import type { FightEvent, FightState, FrameInput, HitCause, Pylon, StepResult, Vec3 } from './types.ts'
import {
  BOSS_BODY_RADIUS_M,
  RAIN_COUNT,
  RAIN_DELAY_MS,
  RAIN_SPREAD_M,
  RAIN_STAGGER_MS,
  BOSS_ORIGIN,
  CORE_HITS,
  GROUND_Y,
  ON_BOSS_Y_M,
  SHRUG_MS,
  COLLAPSE_MS,
  SPAWN_POS,
  ARM_PERIOD_MS,
  ARM_SWEEP_MS,
  ARM_TELEGRAPH_MS,
  ARM_ZONE,
  ARM_JET_ZONES,
  JET_OFFSET_MS,
  JET_ON_MS,
  JET_PERIOD_MS,
  JET_TELEGRAPH_MS,
  SLAP_AT_MS,
  SLAP2_AT_MS,
  SLAP2_POS,
  SLAP_IMPACT_MS,
  SLAP_POS,
  SLAP_RADIUS_M,
  SLAP_TELEGRAPH_MS,
  FOOT_SAFE_POS,
  FOOT_SAFE_RADIUS_M,
  STEAM_OFF_MS,
  STEAM_ON_MS,
  STEAM_TELEGRAPH_MS,
  SHOULDER_ZONE,
  STEAM_ZONES,
  TRANSFORM_AT_HP,
  TRANSFORM_MS,
  VENT_CHARGE_MS,
  ARENA_CENTER,
  ARENA_RADIUS_M,
  ASSIST_DEATHS,
  ASSIST_FACTOR,
  ATTACK_INTERVAL_MS,
  RING_SPEED_MPS,
  RING_TELEGRAPH_MS,
  SLAM_DELAY_MS,
  BOSS_MAX_HP,
  CHECKPOINT_POS,
  DRAIN_DELAY_MS,
  FIRST_ATTACK_DELAY_MS,
  BLADE_HALF_M,
  FLOOR_GRACE_MS,
  CORE_OPEN_MS,
  CORE_SHUT_MS,
  FINAL_ARM_FACTOR,
  FINAL_CORE_HITS,
  SMASH_DELAY_MS,
  SMASH_EVERY_MS,
  STEADY_EPS_M,
  STEADY_MS,
  SMASH_RADIUS_M,
  WALL_DELAY_MS,
  WALL_GAP_DEG,
  WALL_GAP_OFFSET_DEG,
  WALL_SPEED_MPS,
  INTRO_MS,
  INVULN_MS,
  MAX_DT_MS,
  MAX_HEARTS,
  PYLON_CHARGE_MS,
  PYLON_LAYOUTS,
  PYLON_RANGE_M,
  SHIELD_DOWN_MS,
  DETONATE_MS,
  LANCE_EVERY_MS,
  LANCE_FAST_FACTOR,
  LANCE_TELEGRAPH_MS,
  MAX_PLATFORMS_DOWN,
  OVERLOAD_GRACE_MS,
  PLATFORM_DOWN_MS,
  PLATFORM_POS,
  RINGS,
  platformPos,
  RING_CENTER,
  RELAY_CHARGE_MS,
  RELAY_COUNT,
  LANCE_HIT_GRACE_MS,
  RESHAPE_MS,
  RESHAPE_STRIKE_MS
} from './constants.ts'
import { bearing, dist2d, inBox, isGrounded, rainHits, ringHits, slamHits, wallHits } from './hazards.ts'

// Float slack so N frames of dt/T reach exactly 1 at T ms.
const FULL = 1 - 1e-9

export function initialState(): FightState {
  return {
    phase: 'idle',
    phaseMs: 0,
    elapsedMs: 0,
    timerRunning: false,
    introSeen: false,
    bossHp: BOSS_MAX_HP,
    round: 1,
    hearts: MAX_HEARTS,
    invulnMs: 0,
    deaths: 0,
    deathsInPhase: 0,
    assist: false,
    checkpoint: 'arena',
    pylons: [0, 1, 2].map(() => ({ charge: 0, charged: false })),
    shieldDownMs: 0,
    drainUsed: false,
    drainInMs: null,
    lastChargedIndex: null,
    attackCooldownMs: 0,
    nextAttack: 'ring',
    ring: null,
    ringTelegraphMs: null,
    wall: null,
    wallGapDeg: null,
    wallSide: 1,
    slam: null,
    vents: [0, 1].map(() => ({ progress: 0, broken: false })),
    steamOn: false,
    fallPending: false,
    steamHit: false,
    jetCycleMs: 0,
    jetHit: [false, false, false],
    steamCycleMs: 0,
    armCycleMs: 0,
    armState: 'idle',
    rain: [],
    floorLiveInMs: 0,
    coreCycleMs: 0,
    smash: null,
    smashCooldownMs: SMASH_EVERY_MS,
    lastY: 0,
    steadyMs: 0,
    rainCount: 0,
    pylonLayout: 0,
    coreHits: 0,
    onBossMs: 0,
    platDownMs: PLATFORM_POS.map((_, i) => (i < RINGS[0].n ? 0 : Infinity)),
    platLevel: PLATFORM_POS.map(() => 0),
    lance: null,
    lance2: null,
    lanceCooldownMs: 0,
    relay: null,
    relayChargeMs: 0,
    relaysFired: 0,
    ringLevel: 0,
    detonateMs: null
  }
}

// Mutates `s` (step passes its own copy). Costs one heart unless invulnerable; at 0 hearts respawns at the checkpoint.
export function applyHit(s: FightState, events: FightEvent[], cause: HitCause): void {
  if (s.invulnMs > 0) return
  s.hearts -= 1
  s.invulnMs = INVULN_MS
  events.push({ type: 'PlayerHit', hearts: s.hearts, cause })
  if (s.hearts > 0) return
  s.deaths += 1
  s.deathsInPhase += 1
  if (s.deathsInPhase >= ASSIST_DEATHS) s.assist = true
  s.hearts = MAX_HEARTS
  events.push({ type: 'PlayerDied' })
  if (s.shieldDownMs > 0) endShieldWindow(s, events)
  for (const p of s.pylons) if (!p.charged) p.charge = 0
  for (const v of s.vents) if (!v.broken) v.progress = 0
  events.push({ type: 'Respawn', checkpoint: s.checkpoint, at: CHECKPOINT_POS[s.checkpoint] })
}

// Nearest uncharged pylon within range of `p`, or null.
export function pickPylon(p: Vec3, pylons: Pylon[], positions: Vec3[] = PYLON_LAYOUTS[0]): number | null {
  let best: number | null = null
  let bestD = PYLON_RANGE_M
  pylons.forEach((y, i) => {
    const d = dist2d(p, positions[i])
    if (!y.charged && d <= bestD) {
      best = i
      bestD = d
    }
  })
  return best
}

function resetPylons(s: FightState): void {
  for (const p of s.pylons) {
    p.charge = 0
    p.charged = false
  }
  s.drainInMs = null
  s.lastChargedIndex = null
}

function endShieldWindow(s: FightState, events: FightEvent[]): void {
  s.shieldDownMs = 0
  s.coreHits = 0
  resetPylons(s)
  const from = s.pylonLayout
  s.pylonLayout = (from + 1) % PYLON_LAYOUTS.length
  events.push({ type: 'ShieldRestored' }, { type: 'PylonsMoved', from, to: s.pylonLayout })
}

function stepPylons(s: FightState, input: FrameInput, dt: number, events: FightEvent[]): void {
  if (s.drainInMs !== null) {
    s.drainInMs -= dt
    if (s.drainInMs <= 0 && s.lastChargedIndex !== null) {
      s.pylons[s.lastChargedIndex] = { charge: 0, charged: false }
      events.push({ type: 'PylonDrained', index: s.lastChargedIndex })
      s.drainInMs = null
    }
  }
  const target = input.holdingE ? pickPylon(input.playerPos, s.pylons, PYLON_LAYOUTS[s.pylonLayout]) : null
  s.pylons.forEach((p, i) => {
    if (!p.charged && i !== target) p.charge = 0
  })
  if (target === null) return
  const p = s.pylons[target]
  p.charge += dt / PYLON_CHARGE_MS[s.round]
  if (p.charge < FULL) return
  p.charge = 1
  p.charged = true
  s.lastChargedIndex = target
  events.push({ type: 'PylonCharged', index: target })
  const count = s.pylons.filter((y) => y.charged).length
  if (count === s.pylons.length) {
    s.shieldDownMs = SHIELD_DOWN_MS
    s.drainInMs = null
    events.push({ type: 'ShieldBroken' })
  } else if (s.round === 2 && !s.drainUsed && count === 2) {
    s.drainUsed = true
    s.drainInMs = DRAIN_DELAY_MS
    events.push({ type: 'DrainTelegraph', index: target })
  }
}

function stepAttacks(s: FightState, input: FrameInput, dt: number, events: FightEvent[]): void {
  const interval = ATTACK_INTERVAL_MS[s.round] * (s.assist ? ASSIST_FACTOR : 1)
  if (s.ring) {
    s.ring.radius += (RING_SPEED_MPS * dt) / 1000
    if (s.ring.radius > ARENA_RADIUS_M) s.ring = null
    else if (ringHits(input.playerPos, s.ring.radius)) applyHit(s, events, 'ring')
  }
  if (s.wall) {
    if (s.wall.delayMs > 0) s.wall.delayMs -= dt
    else s.wall.radius += (WALL_SPEED_MPS * dt) / 1000
    if (s.wall.radius > ARENA_RADIUS_M) {
      s.wall = null
      s.wallGapDeg = null
    } else if (s.wall.radius > 0 && wallHits(input.playerPos, s.wall.radius, s.wallGapDeg ?? 0, WALL_GAP_DEG[s.round]))
      applyHit(s, events, 'wall')
  }
  if (s.ringTelegraphMs !== null) {
    s.ringTelegraphMs -= dt
    if (s.ringTelegraphMs <= 0) {
      s.ringTelegraphMs = null
      s.ring = { radius: 0 }
      s.wall = { radius: 0, delayMs: WALL_DELAY_MS }
      s.attackCooldownMs = interval
      events.push({ type: 'AttackFired', attack: 'ring', at: ARENA_CENTER })
      return
    }
  }
  if (s.slam) {
    s.slam.remainingMs -= dt
    if (s.slam.remainingMs <= 0) {
      const at = s.slam.at
      s.slam = null
      s.attackCooldownMs = interval
      events.push({ type: 'AttackFired', attack: 'slam', at })
      if (slamHits(input.playerPos, at)) applyHit(s, events, 'slam')
      return
    }
  }
  if (s.rain.length) {
    for (const r of s.rain) r.remainingMs -= dt
    const landed = s.rain.filter((r) => r.remainingMs <= 0)
    s.rain = s.rain.filter((r) => r.remainingMs > 0)
    for (const r of landed) {
      events.push({ type: 'AttackFired', attack: 'rain', at: r.at })
      if (rainHits(input.playerPos, r.at)) applyHit(s, events, 'rain')
    }
    if (s.rain.length) return
    s.attackCooldownMs = interval
  }
  // No new attacks while the shield is down; in-flight ones finish.
  if (s.shieldDownMs > 0 || s.ringTelegraphMs !== null || s.slam || s.wall) return
  s.attackCooldownMs -= dt
  if (s.attackCooldownMs > 0) return
  if (s.nextAttack === 'ring') {
    s.ringTelegraphMs = RING_TELEGRAPH_MS
    s.wallGapDeg = (((bearing(input.playerPos) + s.wallSide * WALL_GAP_OFFSET_DEG) % 360) + 360) % 360
    s.wallSide = -s.wallSide
    events.push({ type: 'AttackTelegraph', attack: 'ring', at: ARENA_CENTER })
    s.nextAttack = 'slam'
  } else if (s.nextAttack === 'slam') {
    // Floor attack: the circle sits on the floor under the player, wherever they stand.
    const at = { ...input.playerPos, y: GROUND_Y }
    s.slam = { at, remainingMs: SLAM_DELAY_MS }
    events.push({ type: 'AttackTelegraph', attack: 'slam', at })
    s.nextAttack = 'rain'
  } else {
    const at = { ...input.playerPos, y: GROUND_Y }
    s.rain = rainSpots(at, s.rainCount++).map((p, i) => ({ at: p, remainingMs: RAIN_DELAY_MS + i * RAIN_STAGGER_MS }))
    events.push({ type: 'AttackTelegraph', attack: 'rain', at })
    s.nextAttack = 'ring'
  }
}

// First spot under the player, the rest on a circle around them (turned per rain), all kept inside the arena.
export function rainSpots(center: Vec3, n: number): Vec3[] {
  const turn = n * 41
  const keep = ARENA_RADIUS_M - 2
  return Array.from({ length: RAIN_COUNT }, (_, i) => {
    const a = ((turn + (i - 1) * (360 / (RAIN_COUNT - 1))) * Math.PI) / 180
    const r = i === 0 ? 0 : RAIN_SPREAD_M
    let x = center.x + r * Math.sin(a) - ARENA_CENTER.x
    let z = center.z + r * Math.cos(a) - ARENA_CENTER.z
    const d = Math.hypot(x, z)
    if (d > keep) {
      x *= keep / d
      z *= keep / d
    }
    return { x: ARENA_CENTER.x + x, y: GROUND_Y, z: ARENA_CENTER.z + z }
  })
}

// Leaving the arena mid-fight drops every attack in flight, so the boss rests instead of freezing mid-swing.
function cancelAttacks(s: FightState, events: FightEvent[]): void {
  if (s.ring === null && s.ringTelegraphMs === null && s.slam === null && !s.rain.length && s.wall === null) return
  s.ring = null
  s.ringTelegraphMs = null
  s.wall = null
  s.wallGapDeg = null
  s.slam = null
  s.rain = []
  s.attackCooldownMs = FIRST_ATTACK_DELAY_MS
  events.push({ type: 'AttackCancelled' })
}

// Standing on the seated boss is not a safe perch: after a warning it shrugs the player back to the arena floor.
function stepShrug(s: FightState, p: Vec3, dt: number, events: FightEvent[]): boolean {
  const onBoss = p.y > GROUND_Y + ON_BOSS_Y_M && dist2d(p, BOSS_ORIGIN) < BOSS_BODY_RADIUS_M
  if (!onBoss) {
    s.onBossMs = 0
    return false
  }
  if (s.onBossMs === 0) events.push({ type: 'ShrugTelegraph' })
  s.onBossMs += dt
  if (s.onBossMs < SHRUG_MS) return false
  s.onBossMs = 0
  events.push({ type: 'ShruggedOff' }, { type: 'Respawn', checkpoint: 'arena', at: CHECKPOINT_POS.arena })
  return true
}

function stepP1(s: FightState, input: FrameInput, dt: number, events: FightEvent[]): void {
  stepAttacks(s, input, dt, events)
  stepShrug(s, input.playerPos, dt, events)
  if (input.clickedChestCore) {
    if (s.shieldDownMs > 0) {
      s.coreHits += 1
      events.push({ type: 'CoreHit', core: 'chest', hits: s.coreHits, of: CORE_HITS })
      if (s.coreHits >= CORE_HITS) {
        s.bossHp -= 1
        events.push({ type: 'BossHit', hp: s.bossHp })
        endShieldWindow(s, events)
        s.round = 2
        if (s.bossHp <= TRANSFORM_AT_HP) startTransform(s, events)
        return
      }
    } else events.push({ type: 'Shielded' })
  }
  if (s.shieldDownMs > 0) {
    s.shieldDownMs -= dt
    if (s.shieldDownMs <= 0) endShieldWindow(s, events)
    return
  }
  stepPylons(s, input, dt, events)
}

function startTransform(s: FightState, events: FightEvent[]): void {
  s.phase = 'transform'
  s.phaseMs = 0
  s.ring = null
  s.ringTelegraphMs = null
  s.wall = null
  s.wallGapDeg = null
  s.slam = null
  s.rain = []
  s.checkpoint = 'foot'
  events.push({ type: 'TransformStarted' })
}

function stepCycles(s: FightState, dt: number, events: FightEvent[]): void {
  const warnAt = STEAM_OFF_MS - STEAM_TELEGRAPH_MS
  if (!s.steamOn && s.steamCycleMs < warnAt && s.steamCycleMs + dt >= warnAt) events.push({ type: 'SteamTelegraph' })
  s.steamCycleMs += dt
  if (!s.steamOn && s.steamCycleMs >= STEAM_OFF_MS) {
    s.steamOn = true
    s.steamHit = false
    events.push({ type: 'SteamOn' })
  }
  if (s.steamOn && s.steamCycleMs >= STEAM_OFF_MS + STEAM_ON_MS) {
    s.steamOn = false
    s.steamCycleMs -= STEAM_OFF_MS + STEAM_ON_MS
    events.push({ type: 'SteamOff' })
  }
  // Sweep starts when the cycle wraps at `period` and occupies the first ARM_SWEEP_MS of the next cycle.
  const period = ARM_PERIOD_MS * (s.assist ? ASSIST_FACTOR : 1) * (s.phase === 'final' ? FINAL_ARM_FACTOR : 1)
  s.armCycleMs += dt
  if (s.armState === 'sweep' && s.armCycleMs >= ARM_SWEEP_MS) s.armState = 'idle'
  if (s.armState === 'idle' && s.armCycleMs >= period - ARM_TELEGRAPH_MS) {
    s.armState = 'telegraph'
    events.push({ type: 'ArmTelegraph' })
  }
  if (s.armState === 'telegraph' && s.armCycleMs >= period) {
    s.armState = 'sweep'
    s.armCycleMs -= period
    events.push({ type: 'ArmSweep' })
  }
}

// Forearm jets and the left-hand slap (phase 2 only). Visual timing lives in the scene; this decides hits.
function stepArmHazards(s: FightState, pos: Vec3, dt: number, armBefore: number, events: FightEvent[]): void {
  const prevCycle = s.jetCycleMs
  s.jetCycleMs += dt
  JET_OFFSET_MS.forEach((off, i) => {
    // Jet i starts its first period `off` ms into phase 2; within a period it is on during the last JET_ON_MS.
    if (s.jetCycleMs < off) return
    const ph = (t: number) => Math.max(0, t - off) % JET_PERIOD_MS
    const onAt = JET_PERIOD_MS - JET_ON_MS
    const a = ph(prevCycle)
    const b = ph(s.jetCycleMs)
    const crossed = (x: number) => (a < x && b >= x) || (b < a && (a < x || b >= x))
    if (crossed(onAt - JET_TELEGRAPH_MS)) events.push({ type: 'JetTelegraph', index: i })
    if (crossed(onAt)) {
      s.jetHit[i] = false
      events.push({ type: 'JetOn', index: i })
    }
    if (b < a) events.push({ type: 'JetOff', index: i })
    if (b >= onAt && !s.jetHit[i] && inBox(pos, ARM_JET_ZONES[i])) {
      s.jetHit[i] = true
      applyHit(s, events, 'jet')
    }
  })
  const now = s.armCycleMs
  const crossedArm = (x: number) => armBefore < x && now >= x
  for (const slap of [
    { pos: SLAP_POS, at: SLAP_AT_MS },
    { pos: SLAP2_POS, at: SLAP2_AT_MS }
  ]) {
    if (crossedArm(slap.at - SLAP_TELEGRAPH_MS)) events.push({ type: 'SlapTelegraph', at: slap.pos })
    if (crossedArm(slap.at)) events.push({ type: 'Slap', at: slap.pos })
    const impact = now >= slap.at && now < slap.at + SLAP_IMPACT_MS
    const near = dist2d(pos, slap.pos) <= SLAP_RADIUS_M && Math.abs(pos.y - slap.pos.y) < 3
    if (impact && near) applyHit(s, events, 'slap')
  }
}

function onFloor(p: Vec3): boolean {
  return isGrounded(p) && dist2d(p, ARENA_CENTER) < ARENA_RADIUS_M && dist2d(p, FOOT_SAFE_POS) > FOOT_SAFE_RADIUS_M
}

// Falling off always puts the player back on the checkpoint, even with hearts left. One fall costs one heart:
// frames spent on the floor until the teleport lands (can exceed INVULN_MS in the Explorer) only re-request it.
function stepFall(s: FightState, pos: Vec3, events: FightEvent[]): boolean {
  if (!onFloor(pos) || s.floorLiveInMs > 0) {
    s.fallPending = false
    return false
  }
  const n = events.length
  if (!s.fallPending) applyHit(s, events, 'floor')
  s.fallPending = true
  if (!events.slice(n).some((e) => e.type === 'Respawn')) {
    events.push({ type: 'Respawn', checkpoint: s.checkpoint, at: CHECKPOINT_POS[s.checkpoint] })
  }
  return true
}

// Where the sweep blade is right now (world x), or null when no sweep is under way.
export function bladeX(s: FightState): number | null {
  if (s.armState !== 'sweep') return null
  const k = Math.min(1, s.armCycleMs / ARM_SWEEP_MS)
  return ARM_ZONE.max.x - (ARM_ZONE.max.x - ARM_ZONE.min.x) * k
}

function bladeHits(s: FightState, pos: Vec3): boolean {
  const x = bladeX(s)
  return x !== null && inBox(pos, ARM_ZONE) && Math.abs(pos.x - x) < BLADE_HALF_M
}

export function coreOpen(s: FightState): boolean {
  return s.coreCycleMs % (CORE_OPEN_MS + CORE_SHUT_MS) < CORE_OPEN_MS
}

// Last stand: shoot the head core while it is open, keep off the smash circles and out of the arm sweep.
function stepFinal(s: FightState, input: FrameInput, dt: number, events: FightEvent[]): void {
  const pos = input.playerPos
  const wasOpen = coreOpen(s)
  s.coreCycleMs += dt
  if (wasOpen !== coreOpen(s)) events.push({ type: coreOpen(s) ? 'CoreOpened' : 'CoreSealed' })
  if (input.clickedHeadCore) {
    if (!coreOpen(s)) events.push({ type: 'CoreDeflected' })
    else {
      s.coreHits += 1
      events.push({ type: 'CoreHit', core: 'head', hits: s.coreHits, of: FINAL_CORE_HITS })
      if (s.coreHits >= FINAL_CORE_HITS) {
        startOverload(s, pos, events)
        return
      }
    }
  }
  s.steadyMs = Math.abs(pos.y - s.lastY) < STEADY_EPS_M ? s.steadyMs + dt : 0
  s.lastY = pos.y
  stepCycles(s, dt, events)
  if (stepFall(s, pos, events)) return
  if (bladeHits(s, pos)) applyHit(s, events, 'arm')
  if (s.smash) {
    s.smash.remainingMs -= dt
    if (s.smash.remainingMs <= 0) {
      const at = s.smash.at
      s.smash = null
      s.smashCooldownMs = SMASH_EVERY_MS
      events.push({ type: 'AttackFired', attack: 'smash', at })
      if (dist2d(pos, at) <= SMASH_RADIUS_M && Math.abs(pos.y - at.y) < 3) applyHit(s, events, 'smash')
    }
    return
  }
  s.smashCooldownMs -= dt
  if (s.smashCooldownMs > 0 || s.steadyMs < STEADY_MS) return
  const at = { ...pos }
  s.smash = { at, remainingMs: SMASH_DELAY_MS }
  events.push({ type: 'AttackTelegraph', attack: 'smash', at })
}

// --- Overload finale: ring platforms, the core lance on the player's platform, three relays.
const NP = PLATFORM_POS.length
const ringDist = (a: number, b: number) => {
  const d = Math.abs(a - b) % NP
  return Math.min(d, NP - d)
}

// The up platform the player stands on (feet within a band over its top), or null.
export function platformAt(p: Vec3, down: number[], lv: number[] = PLATFORM_POS.map(() => 0)): number | null {
  for (let i = 0; i < NP; i++) {
    if (down[i] > 0) continue
    const q = platformPos(i, lv[i])
    if (dist2d(p, q) <= RINGS[lv[i]].size / 2 + 0.3 && p.y >= q.y - 0.6 && p.y <= q.y + 3) return i
  }
  return null
}

// Nearest up platform to `p` (all down: nearest of all), each on its own ring.
export function nearestPlatform(p: Vec3, down: number[], lv: number[] = PLATFORM_POS.map(() => 0)): number {
  const d = (i: number) => dist2d(p, platformPos(i, lv[i]))
  let best = -1
  let any = 0
  for (let i = 0; i < NP; i++) {
    if (d(i) < d(any)) any = i
    if (down[i] === 0 && (best < 0 || d(i) < d(best))) best = i
  }
  return best < 0 ? any : best
}

// Lights the next relay on an up platform across the ring from the player (at least 2 steps away).
function lightRelay(s: FightState, pos: Vec3, events: FightEvent[]): void {
  const ref =
    platformAt(pos, s.platDownMs, s.platLevel) ??
    nearestPlatform(
      pos,
      PLATFORM_POS.map(() => 0)
    )
  const start = (ref + Math.floor(NP / 2)) % NP
  for (let k = 0; k < NP; k++) {
    const i = (start + (k % 2 ? (k + 1) / 2 : -k / 2) + NP) % NP // start, +1, -1, +2, -2...
    if (s.platDownMs[i] === 0 && ringDist(i, ref) >= 2 && i !== s.relay) {
      s.relay = i
      s.relayChargeMs = 0
      events.push({ type: 'RelayLit', platform: i })
      return
    }
  }
}

// A relay fired: the core blows every other platform down and a smaller ring rises RESHAPE_MS later; the platform the
// player fired from is locked on and struck at RESHAPE_STRIKE_MS, so they must jump to the new ring.
function reshape(s: FightState, mine: number, events: FightEvent[]): void {
  s.ringLevel = Math.min(s.relaysFired, RINGS.length - 1)
  s.platDownMs.forEach((d, i) => {
    if (i === mine) return
    if (d === 0) events.push({ type: 'PlatformDown', platform: i })
    s.platDownMs[i] = i < RINGS[s.ringLevel].n ? RESHAPE_MS : Infinity
  })
  s.lance = { platform: mine, remainingMs: RESHAPE_STRIKE_MS }
  s.lance2 = null
  events.push({ type: 'LanceTelegraph', platform: mine, second: false })
  s.lanceCooldownMs = RESHAPE_STRIKE_MS + 600
  s.relay = null
  s.relayChargeMs = 0
}

function startOverload(s: FightState, pos: Vec3, events: FightEvent[]): void {
  s.phase = 'overload'
  s.phaseMs = 0
  s.coreHits = 0
  s.smash = null
  s.armState = 'idle'
  s.platDownMs = PLATFORM_POS.map((_, i) => (i < RINGS[0].n ? 0 : Infinity)) // Infinity: not on this ring
  s.platLevel = PLATFORM_POS.map(() => 0)
  s.lance = null
  s.lance2 = null
  s.lanceCooldownMs = OVERLOAD_GRACE_MS
  s.relay = null
  s.relayChargeMs = 0
  s.relaysFired = 0
  s.ringLevel = 0
  s.detonateMs = null
  events.push({ type: 'OverloadStarted' })
  lightRelay(s, pos, events)
}

// Timer stops at the winning blow; elapsedMs is the clear time.
function startCollapse(s: FightState, events: FightEvent[]): void {
  s.coreHits = 0
  s.phase = 'collapse'
  s.phaseMs = 0
  s.timerRunning = false
  s.smash = null
  s.armState = 'idle'
  events.push({ type: 'CollapseStarted' })
}

function stepOverload(s: FightState, input: FrameInput, dt: number, events: FightEvent[]): void {
  const n = events.length
  overloadBody(s, input, dt, events)
  // The deck cannot reach the far rings: a fall or a death puts the player back on an up platform of the ring.
  for (let k = n; k < events.length; k++) {
    const e = events[k]
    if (e.type !== 'Respawn' || s.phase !== 'overload') continue
    const i = s.platDownMs.findIndex(
      (d, j) => d === 0 && j !== s.relay && j !== s.lance?.platform && j !== s.lance2?.platform
    )
    if (i >= 0) events[k] = { ...e, at: { ...platformPos(i, s.platLevel[i]), y: RING_CENTER.y + 0.3 } }
  }
}

function overloadBody(s: FightState, input: FrameInput, dt: number, events: FightEvent[]): void {
  const pos = input.playerPos
  if (s.detonateMs !== null) {
    s.detonateMs -= dt
    if (s.detonateMs > 0) return
    s.detonateMs = null
    events.push({ type: 'CoreDetonated' })
    startCollapse(s, events)
    return
  }
  s.platDownMs.forEach((d, i) => {
    if (d <= 0) return
    s.platDownMs[i] = Math.max(0, d - dt)
    if (s.platDownMs[i] > 0) return
    if (i >= RINGS[s.ringLevel].n) {
      s.platDownMs[i] = Infinity // a struck platform with no place on the current ring stays gone
      return
    }
    s.platLevel[i] = s.ringLevel // it comes back up on the current ring
    events.push({ type: 'PlatformUp', platform: i })
  })
  if (stepFall(s, pos, events)) return
  for (const second of [false, true]) {
    const l = second ? s.lance2 : s.lance
    if (!l) continue
    l.remainingMs -= dt
    if (l.remainingMs > 0) continue
    if (second) s.lance2 = null
    else s.lance = null
    events.push({ type: 'LanceFired', platform: l.platform, second })
    if (platformAt(pos, s.platDownMs, s.platLevel) === l.platform) {
      applyHit(s, events, 'lance')
      s.invulnMs = Math.max(s.invulnMs, LANCE_HIT_GRACE_MS)
    }
    s.platDownMs[l.platform] = PLATFORM_DOWN_MS
    events.push({ type: 'PlatformDown', platform: l.platform })
    if (l.platform === s.relay) lightRelay(s, pos, events)
  }
  const slow = s.assist ? ASSIST_FACTOR : 1
  const period = LANCE_EVERY_MS * (s.relaysFired >= 2 ? LANCE_FAST_FACTOR : 1) * slow
  // Down platforms plus lances in flight: a new lance never makes more than MAX_PLATFORMS_DOWN.
  const busy = () =>
    s.platDownMs.filter((d) => d > 0 && d !== Infinity).length + (s.lance ? 1 : 0) + (s.lance2 ? 1 : 0)
  const mine = platformAt(pos, s.platDownMs, s.platLevel) ?? nearestPlatform(pos, s.platDownMs, s.platLevel)
  const before = s.lanceCooldownMs
  s.lanceCooldownMs -= dt
  if (s.lanceCooldownMs <= 0 && !s.lance) {
    s.lanceCooldownMs = period
    if (s.platDownMs[mine] === 0 && busy() < MAX_PLATFORMS_DOWN) {
      s.lance = { platform: mine, remainingMs: LANCE_TELEGRAPH_MS * slow }
      events.push({ type: 'LanceTelegraph', platform: mine, second: false })
    }
  } else if (s.relaysFired >= 1 && !s.lance2 && before > period / 2 && s.lanceCooldownMs <= period / 2) {
    // Second lance, half a period after the first, on an up platform across from the player.
    for (let k = 0; k < NP; k++) {
      const i = (mine + 3 + k) % NP
      if (i === mine || s.platDownMs[i] > 0 || i === s.lance?.platform) continue
      if (busy() >= MAX_PLATFORMS_DOWN) break
      s.lance2 = { platform: i, remainingMs: LANCE_TELEGRAPH_MS * slow }
      events.push({ type: 'LanceTelegraph', platform: i, second: true })
      break
    }
  }
  if (s.relay === null) lightRelay(s, pos, events) // after a reshape: as soon as the new ring is up
  if (s.relay !== null && platformAt(pos, s.platDownMs, s.platLevel) === s.relay) s.relayChargeMs += dt
  else s.relayChargeMs = 0
  if (s.relay === null || s.relayChargeMs < RELAY_CHARGE_MS) return
  s.relaysFired += 1
  events.push({ type: 'RelayFired', platform: s.relay, n: s.relaysFired })
  if (s.relaysFired < RELAY_COUNT) {
    reshape(s, s.relay, events)
    return
  }
  s.timerRunning = false
  s.detonateMs = DETONATE_MS
  s.lance = null
  s.lance2 = null
  s.relay = null
  s.relayChargeMs = 0
}

function stepP2(s: FightState, input: FrameInput, dt: number, events: FightEvent[]): void {
  const pos = input.playerPos
  const armBefore = s.armCycleMs
  if (s.floorLiveInMs > 0) {
    s.floorLiveInMs -= dt
    if (s.floorLiveInMs <= 0) {
      s.floorLiveInMs = 0
      events.push({ type: 'FloorLive' })
    }
  }
  stepCycles(s, dt, events)
  if (stepFall(s, pos, events)) return
  stepArmHazards(s, pos, dt, armBefore, events)
  if (s.checkpoint !== 'shoulder' && inBox(pos, SHOULDER_ZONE)) {
    s.checkpoint = 'shoulder'
    events.push({ type: 'CheckpointReached', checkpoint: 'shoulder' })
  }
  const inSteam = s.steamOn && !s.steamHit && s.vents.some((v, i) => !v.broken && inBox(pos, STEAM_ZONES[i]))
  if (inSteam) s.steamHit = true
  if (inSteam) applyHit(s, events, 'steam')
  else if (bladeHits(s, pos)) applyHit(s, events, 'arm')
  s.vents.forEach((v, i) => {
    if (v.broken) return
    // The plate is the steam zone footprint, so charging always means standing in the steam's path.
    if (!input.holdingE || !inBox(pos, STEAM_ZONES[i])) {
      v.progress = 0
      return
    }
    if (s.steamOn) return // charging pauses while steam is on
    v.progress += dt / VENT_CHARGE_MS
    if (v.progress < FULL) return
    v.progress = 1
    v.broken = true
    s.bossHp -= 1
    events.push({ type: 'VentBroken', index: i })
  })
  if (s.vents.every((v) => v.broken)) {
    // Owner 2026-11-30: no head-core shooting. The back deck blows, the core tears free (FinalStarted visuals) and
    // the overload starts at once. stepFinal is no longer reached.
    s.steamOn = false
    s.armState = 'idle'
    s.armCycleMs = 0
    events.push({ type: 'FinalStarted' })
    startOverload(s, pos, events)
  }
}

// Explicit deep copy: the Decentraland runtime has no structuredClone.
function copyState(p: FightState): FightState {
  return {
    ...p,
    pylons: p.pylons.map((y) => ({ ...y })),
    ring: p.ring && { ...p.ring },
    wall: p.wall && { ...p.wall },
    slam: p.slam && { at: { ...p.slam.at }, remainingMs: p.slam.remainingMs },
    rain: p.rain.map((r) => ({ at: { ...r.at }, remainingMs: r.remainingMs })),
    smash: p.smash && { at: { ...p.smash.at }, remainingMs: p.smash.remainingMs },
    vents: p.vents.map((v) => ({ ...v })),
    jetHit: [...p.jetHit],
    platDownMs: [...p.platDownMs],
    platLevel: [...p.platLevel],
    lance: p.lance && { ...p.lance },
    lance2: p.lance2 && { ...p.lance2 }
  }
}

export function step(prev: FightState, input: FrameInput, dtMs: number): StepResult {
  const dt = Math.min(Math.max(dtMs, 0), MAX_DT_MS)
  const s = copyState(prev)
  const events: FightEvent[] = []
  s.invulnMs = Math.max(0, s.invulnMs - dt)
  if (s.timerRunning) s.elapsedMs += dt

  if (s.phase === 'idle') {
    if (input.inArena && !s.introSeen) {
      s.phase = 'intro'
      s.phaseMs = 0
      s.introSeen = true
      s.timerRunning = true
      events.push({ type: 'IntroStarted' })
    }
  } else if (s.phase === 'intro') {
    s.phaseMs += dt
    if (s.phaseMs >= INTRO_MS) {
      s.phase = 'p1'
      s.phaseMs = 0
      s.attackCooldownMs = FIRST_ATTACK_DELAY_MS
      events.push({ type: 'FightStarted' })
    }
  } else if (s.phase === 'transform') {
    s.phaseMs += dt
    if (s.phaseMs >= TRANSFORM_MS) {
      s.phase = 'p2'
      s.phaseMs = 0
      s.deathsInPhase = 0
      s.assist = false
      s.steamOn = false
      s.steamCycleMs = 0
      s.armCycleMs = 0
      s.armState = 'idle'
      s.jetCycleMs = 0
      s.jetHit = [false, false, false]
      s.floorLiveInMs = FLOOR_GRACE_MS
      events.push({ type: 'TransformEnded' })
    }
  } else if (s.phase === 'final') {
    stepFinal(s, input, dt, events)
  } else if (s.phase === 'overload') {
    stepOverload(s, input, dt, events)
  } else if (s.phase === 'collapse') {
    s.phaseMs += dt
    if (s.phaseMs >= COLLAPSE_MS) {
      s.phase = 'victory'
      events.push({ type: 'Victory', timeMs: s.elapsedMs, deaths: s.deaths })
    }
  } else if (s.phase === 'victory') {
    if (input.playAgain) {
      events.push({ type: 'Reset' }, { type: 'Respawn', checkpoint: 'arena', at: SPAWN_POS })
      return { state: initialState(), events }
    }
  } else if (!input.inArena) {
    // Outside the arena the fight pauses (boss idles); the run timer keeps going.
    if (s.phase === 'p1') cancelAttacks(s, events)
  } else if (s.phase === 'p1') {
    stepP1(s, input, dt, events)
  } else if (s.phase === 'p2') {
    stepP2(s, input, dt, events)
  }
  return { state: s, events }
}
