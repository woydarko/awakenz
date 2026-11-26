import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, step, applyHit } from '../src/logic/fight.ts'
import { ringHits, slamHits } from '../src/logic/hazards.ts'
import {
  ARENA_CENTER,
  ARENA_RADIUS_M,
  ASSIST_DEATHS,
  ASSIST_FACTOR,
  ATTACK_INTERVAL_MS,
  RING_TELEGRAPH_MS,
  SLAM_DELAY_MS,
  SLAM_RADIUS_M,
  SHIELD_DOWN_MS
} from '../src/logic/constants.ts'
import type { FightState } from '../src/logic/types.ts'
import { input, offset, run, types } from './helpers.ts'

const NEVER = 1e9
function p1(over: Partial<FightState> = {}): FightState {
  return { ...initialState(), phase: 'p1', timerRunning: true, introSeen: true, attackCooldownMs: NEVER, ...over }
}
const at10 = (y: number) => offset(ARENA_CENTER, 10, 0, y)
const attackEvents = (ev: { type: string }[]) => types(ev).filter((t) => t === 'AttackTelegraph' || t === 'AttackFired')

test('ring hits grounded player', () => {
  const r = step(p1({ ring: { radius: 9.5 } }), input({ playerPos: at10(0) }), 100)
  assert.ok(r.state.ring && r.state.ring.radius >= 10)
  assert.ok(types(r.events).includes('PlayerHit'))
})

test('ring misses airborne player', () => {
  const r = step(p1({ ring: { radius: 9.5 } }), input({ playerPos: at10(1.0) }), 100)
  assert.ok(!types(r.events).includes('PlayerHit'))
  assert.equal(ringHits(at10(1.0), 10), false)
  assert.equal(ringHits(at10(0), 10), true)
})

test('ring is removed past the arena edge', () => {
  const r = step(p1({ ring: { radius: ARENA_RADIUS_M } }), input(), 100)
  assert.equal(r.state.ring, null)
})

test('ring telegraph precedes spawn by 1 s', () => {
  let r = step(p1({ attackCooldownMs: 0 }), input(), 100)
  assert.deepEqual(
    r.events.filter((e) => e.type === 'AttackTelegraph'),
    [{ type: 'AttackTelegraph', attack: 'ring', at: ARENA_CENTER }]
  )
  r = run(r.state, input(), RING_TELEGRAPH_MS - 100)
  assert.ok(!types(r.events).includes('AttackFired'))
  r = run(r.state, input(), 100)
  assert.deepEqual(
    r.events.filter((e) => e.type === 'AttackFired'),
    [{ type: 'AttackFired', attack: 'ring', at: ARENA_CENTER }]
  )
  assert.deepEqual(r.state.ring, { radius: 0 })
  assert.equal(r.state.nextAttack, 'slam')
})

test('slam telegraphs at the player position', () => {
  const pos = at10(0)
  const r = step(p1({ attackCooldownMs: 0, nextAttack: 'slam' }), input({ playerPos: pos }), 100)
  assert.deepEqual(r.events, [{ type: 'AttackTelegraph', attack: 'slam', at: pos }])
  assert.deepEqual(r.state.slam, { at: pos, remainingMs: SLAM_DELAY_MS })
  assert.equal(r.state.nextAttack, 'ring')
})

test('slam misses at 3.5 m, hits at 2.5 m', () => {
  const s = p1({ slam: { at: at10(0), remainingMs: 100 } })
  let r = step(s, input({ playerPos: offset(at10(0), 3.5) }), 100)
  assert.ok(types(r.events).includes('AttackFired'))
  assert.ok(!types(r.events).includes('PlayerHit'))
  assert.equal(r.state.slam, null)
  r = step(s, input({ playerPos: offset(at10(0), 2.5) }), 100)
  assert.ok(types(r.events).includes('PlayerHit'))
  assert.equal(slamHits(offset(at10(0), SLAM_RADIUS_M + 0.5), at10(0)), false)
})

test('slam telegraph is at least 1 s', () => {
  assert.ok(SLAM_DELAY_MS >= 1000)
})

test('next interval counts from AttackFired; round 2 attacks more often', () => {
  const s = p1({ slam: { at: at10(0), remainingMs: 100 } })
  assert.equal(step(s, input(), 100).state.attackCooldownMs, ATTACK_INTERVAL_MS[1])
  assert.equal(step({ ...s, round: 2 }, input(), 100).state.attackCooldownMs, ATTACK_INTERVAL_MS[2])
  assert.ok(ATTACK_INTERVAL_MS[2] < ATTACK_INTERVAL_MS[1])
})

test('assist after 2 deaths in phase scales intervals by 1.25', () => {
  const s = p1({ hearts: 1, deathsInPhase: ASSIST_DEATHS - 1 })
  applyHit(s, [])
  assert.equal(s.assist, true)
  const r = step({ ...s, slam: { at: at10(0), remainingMs: 100 } }, input(), 100)
  assert.equal(r.state.attackCooldownMs, ATTACK_INTERVAL_MS[1] * ASSIST_FACTOR)
})

test('one death does not enable assist', () => {
  const s = p1({ hearts: 1 })
  applyHit(s, [])
  assert.equal(s.assist, false)
})

test('leaving the arena pauses attacks', () => {
  const r = run(p1({ attackCooldownMs: 500 }), input({ inArena: false }), 10000)
  assert.deepEqual(attackEvents(r.events), [])
  assert.equal(r.state.attackCooldownMs, 500)
})

test('no attacks during shield window', () => {
  const r = run(p1({ attackCooldownMs: 0, shieldDownMs: SHIELD_DOWN_MS }), input(), SHIELD_DOWN_MS - 100)
  assert.deepEqual(attackEvents(r.events), [])
})

test('attacks alternate ring, slam, ring', () => {
  const r = run(p1({ attackCooldownMs: 0, invulnMs: Number.POSITIVE_INFINITY }), input(), 3 * ATTACK_INTERVAL_MS[1])
  const kinds = r.events.flatMap((e) => (e.type === 'AttackTelegraph' ? [e.attack] : []))
  assert.deepEqual(kinds.slice(0, 3), ['ring', 'slam', 'ring'])
})
