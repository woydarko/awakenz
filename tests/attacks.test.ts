import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, step, applyHit, rainSpots } from '../src/logic/fight.ts'
import { bearing, ringHits, slamHits, wallHits } from '../src/logic/hazards.ts'
import {
  ARENA_CENTER,
  ARENA_RADIUS_M,
  ASSIST_DEATHS,
  ASSIST_FACTOR,
  ATTACK_INTERVAL_MS,
  RAIN_COUNT,
  RAIN_DELAY_MS,
  RAIN_RADIUS_M,
  RAIN_STAGGER_MS,
  RING_TELEGRAPH_MS,
  WALL_DELAY_MS,
  WALL_GAP_DEG,
  WALL_SPEED_MPS,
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
  assert.equal(r.state.nextAttack, 'rain')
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

test('attacks cycle ring, slam, rain, ring', () => {
  const r = run(p1({ attackCooldownMs: 0, invulnMs: Number.POSITIVE_INFINITY }), input(), 8 * ATTACK_INTERVAL_MS[1])
  const kinds = r.events.flatMap((e) => (e.type === 'AttackTelegraph' ? [e.attack] : []))
  assert.deepEqual(kinds.slice(0, 4), ['ring', 'slam', 'rain', 'ring'])
})

test('rain drops RAIN_COUNT chunks, the first under the player, then hands over to ring', () => {
  const pos = at10(0)
  let r = step(p1({ attackCooldownMs: 0, nextAttack: 'rain' }), input({ playerPos: pos }), 100)
  assert.deepEqual(r.events, [{ type: 'AttackTelegraph', attack: 'rain', at: pos }])
  assert.equal(r.state.rain.length, RAIN_COUNT)
  assert.deepEqual(r.state.rain[0].at, pos)
  assert.equal(r.state.nextAttack, 'ring')
  // Standing still under the first chunk: hit once when it lands.
  r = run(r.state, input({ playerPos: pos }), RAIN_DELAY_MS)
  assert.equal(r.events.filter((e) => e.type === 'PlayerHit').length, 1)
  r = run(r.state, input({ playerPos: offset(pos, 15) }), RAIN_STAGGER_MS * RAIN_COUNT)
  assert.equal(r.state.rain.length, 0)
  assert.ok(r.state.attackCooldownMs > 0)
})

test('rain spots stay inside the arena and apart', () => {
  for (let n = 0; n < 6; n++) {
    const spots = rainSpots(offset(ARENA_CENTER, ARENA_RADIUS_M - 1), n)
    for (const p of spots) assert.ok(Math.hypot(p.x - ARENA_CENTER.x, p.z - ARENA_CENTER.z) <= ARENA_RADIUS_M - 2 + 1e-9)
    const mid = rainSpots(ARENA_CENTER, n)
    for (let i = 1; i < mid.length; i++)
      assert.ok(Math.hypot(mid[i].x - mid[0].x, mid[i].z - mid[0].z) > RAIN_RADIUS_M * 2)
  }
})

test('leaving the arena cancels attacks in flight', () => {
  const s = p1({ slam: { at: at10(0), remainingMs: 500 }, ringTelegraphMs: 300 })
  const r = step(s, input({ inArena: false }), 100)
  assert.deepEqual(r.events, [{ type: 'AttackCancelled' }])
  assert.equal(r.state.slam, null)
  assert.equal(r.state.ringTelegraphMs, null)
  assert.equal(step(r.state, input({ inArena: false }), 100).events.length, 0)
})

test('shockwave telegraph marks a wall gap 90 degrees around from the player, alternating sides', () => {
  const pos = offset(ARENA_CENTER, 10) // bearing 90 (+x)
  let r = step(p1({ attackCooldownMs: 0 }), input({ playerPos: pos }), 100)
  assert.equal(bearing(pos), 90)
  assert.equal(r.state.wallGapDeg, 180)
  r = run(r.state, input({ playerPos: pos, inArena: true }), RING_TELEGRAPH_MS)
  assert.ok(r.state.wall)
  const next = step(p1({ attackCooldownMs: 0, wallSide: -1 }), input({ playerPos: pos }), 100)
  assert.equal(next.state.wallGapDeg, 0)
})

test('energy wall cannot be jumped but the gap is safe', () => {
  const gap = 0 // toward -z
  const at = (deg: number, y = 0) => {
    const a = (deg * Math.PI) / 180
    return { x: ARENA_CENTER.x + 10 * Math.sin(a), y, z: ARENA_CENTER.z - 10 * Math.cos(a) }
  }
  assert.equal(wallHits(at(90, 1.2), 10, gap, WALL_GAP_DEG[1]), true) // jumping does not help
  assert.equal(wallHits(at(20), 10, gap, WALL_GAP_DEG[1]), false) // inside the 60 degree gap
  assert.equal(wallHits(at(-40), 10, gap, WALL_GAP_DEG[1]), true)
  assert.equal(wallHits(at(-40), 10, gap, 90), false)
  // In the state machine: the wall starts after WALL_DELAY_MS and hits a grounded player out of the gap.
  const s = p1({ wall: { radius: 0, delayMs: WALL_DELAY_MS }, wallGapDeg: gap })
  const r = run(s, input({ playerPos: at(180) }), WALL_DELAY_MS + (10 / WALL_SPEED_MPS) * 1000 + 100)
  assert.ok(r.events.some((e) => e.type === 'PlayerHit' && e.cause === 'wall'))
})
