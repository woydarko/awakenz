import type { FightEvent, FightState, FrameInput, StepResult } from './types.ts'
import { BOSS_MAX_HP, CHECKPOINT_POS, INVULN_MS, MAX_DT_MS, MAX_HEARTS } from './constants.ts'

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
  events.push({ type: 'Respawn', checkpoint: s.checkpoint, at: CHECKPOINT_POS[s.checkpoint] })
}

export function step(prev: FightState, input: FrameInput, dtMs: number): StepResult {
  const dt = Math.min(Math.max(dtMs, 0), MAX_DT_MS)
  const s = structuredClone(prev)
  const events: FightEvent[] = []
  s.invulnMs = Math.max(0, s.invulnMs - dt)
  if (s.timerRunning) s.elapsedMs += dt
  void input
  return { state: s, events }
}
