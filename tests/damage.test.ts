import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, step, applyHit } from '../src/logic/fight.ts'
import { CHECKPOINT_POS, INVULN_MS, MAX_DT_MS, MAX_HEARTS } from '../src/logic/constants.ts'
import type { FightEvent } from '../src/logic/types.ts'
import { input } from './helpers.ts'

test('initial state', () => {
  const s = initialState()
  assert.equal(s.phase, 'idle')
  assert.equal(s.hearts, MAX_HEARTS)
  assert.equal(s.bossHp, 4)
  assert.equal(s.checkpoint, 'arena')
  assert.equal(s.pylons.length, 3)
  assert.ok(s.pylons.every((p) => !p.charged && p.charge === 0))
  assert.equal(s.vents.length, 2)
  assert.ok(s.vents.every((v) => !v.broken))
})

test('hit costs one heart and grants invulnerability', () => {
  const s = initialState()
  const ev: FightEvent[] = []
  applyHit(s, ev, 'ring')
  assert.equal(s.hearts, 2)
  assert.equal(s.invulnMs, INVULN_MS)
  assert.deepEqual(ev, [{ type: 'PlayerHit', hearts: 2, cause: 'ring' }])
})

test('second hit within 1 s is ignored', () => {
  let s = initialState()
  applyHit(s, [])
  s = step(s, input({ inArena: false }), 500).state
  const ev: FightEvent[] = []
  applyHit(s, ev)
  assert.equal(s.hearts, 2)
  assert.deepEqual(ev, [])
})

test('zero hearts respawns at checkpoint with full hearts, boss hp kept', () => {
  const s = { ...initialState(), phase: 'p1' as const, bossHp: 3, hearts: 1 }
  const ev: FightEvent[] = []
  applyHit(s, ev)
  assert.ok(ev.some((e) => e.type === 'PlayerDied'))
  assert.deepEqual(
    ev.find((e) => e.type === 'Respawn'),
    { type: 'Respawn', checkpoint: 'arena', at: CHECKPOINT_POS.arena }
  )
  assert.equal(s.hearts, 3)
  assert.equal(s.bossHp, 3)
  assert.equal(s.deaths, 1)
  assert.equal(s.deathsInPhase, 1)
  assert.equal(s.invulnMs, INVULN_MS)
})

test('dt is clamped', () => {
  const s = { ...initialState(), phase: 'p1' as const, timerRunning: true }
  const r = step(s, input(), 5000)
  assert.equal(r.state.elapsedMs, s.elapsedMs + MAX_DT_MS)
})

test('step does not mutate its input', () => {
  const s = { ...initialState(), phase: 'p1' as const, timerRunning: true, invulnMs: 500 }
  const snapshot = structuredClone(s)
  step(s, input(), 100)
  assert.deepEqual(s, snapshot)
})
