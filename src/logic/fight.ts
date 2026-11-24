import type { FightEvent, FightState, FrameInput, Pylon, StepResult, Vec3 } from './types.ts'
import {
  BOSS_MAX_HP,
  CHECKPOINT_POS,
  DRAIN_DELAY_MS,
  FIRST_ATTACK_DELAY_MS,
  INTRO_MS,
  INVULN_MS,
  MAX_DT_MS,
  MAX_HEARTS,
  PYLON_CHARGE_MS,
  PYLON_POS,
  PYLON_RANGE_M,
  SHIELD_DOWN_MS
} from './constants.ts'
import { dist2d } from './hazards.ts'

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
    slam: null,
    vents: [0, 1].map(() => ({ progress: 0, broken: false })),
    steamOn: false,
    steamCycleMs: 0,
    armCycleMs: 0,
    armState: 'idle'
  }
}

// Mutates `s` (step passes its own copy). Costs one heart unless invulnerable; at 0 hearts respawns at the checkpoint.
export function applyHit(s: FightState, events: FightEvent[]): void {
  if (s.invulnMs > 0) return
  s.hearts -= 1
  s.invulnMs = INVULN_MS
  events.push({ type: 'PlayerHit', hearts: s.hearts })
  if (s.hearts > 0) return
  s.deaths += 1
  s.deathsInPhase += 1
  s.hearts = MAX_HEARTS
  events.push({ type: 'PlayerDied' })
  if (s.shieldDownMs > 0) endShieldWindow(s, events)
  for (const p of s.pylons) if (!p.charged) p.charge = 0
  events.push({ type: 'Respawn', checkpoint: s.checkpoint, at: CHECKPOINT_POS[s.checkpoint] })
}

// Nearest uncharged pylon within range of `p`, or null.
export function pickPylon(p: Vec3, pylons: Pylon[], positions: Vec3[] = PYLON_POS): number | null {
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
  resetPylons(s)
  events.push({ type: 'ShieldRestored' })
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
  const target = input.holdingE ? pickPylon(input.playerPos, s.pylons) : null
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

function stepP1(s: FightState, input: FrameInput, dt: number, events: FightEvent[]): void {
  if (input.clickedChestCore) {
    if (s.shieldDownMs > 0) {
      s.bossHp -= 1
      events.push({ type: 'BossHit', hp: s.bossHp })
      endShieldWindow(s, events)
      s.round = 2
      return
    }
    events.push({ type: 'Shielded' })
  }
  if (s.shieldDownMs > 0) {
    s.shieldDownMs -= dt
    if (s.shieldDownMs <= 0) endShieldWindow(s, events)
    return
  }
  stepPylons(s, input, dt, events)
}

export function step(prev: FightState, input: FrameInput, dtMs: number): StepResult {
  const dt = Math.min(Math.max(dtMs, 0), MAX_DT_MS)
  const s = structuredClone(prev)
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
  } else if (s.phase === 'p1') {
    stepP1(s, input, dt, events)
  }
  return { state: s, events }
}
