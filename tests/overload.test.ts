import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, nearestPlatform, platformAt, step } from '../src/logic/fight.ts'
import {
  CHECKPOINT_POS,
  DETONATE_MS,
  FINAL_CORE_HITS,
  LANCE_TELEGRAPH_MS,
  PLATFORM_DOWN_MS,
  PLATFORM_POS,
  RELAY_CHARGE_MS
} from '../src/logic/constants.ts'
import type { FightEvent, FightState } from '../src/logic/types.ts'
import { input, run, types } from './helpers.ts'

const N = PLATFORM_POS.length
const ringDist = (a: number, b: number) => Math.min(Math.abs(a - b), N - Math.abs(a - b))
const on = (i: number) => input({ playerPos: PLATFORM_POS[i] })
const ov = (over: Partial<FightState> = {}): FightState => ({
  ...initialState(),
  phase: 'overload',
  bossHp: 0,
  introSeen: true,
  timerRunning: true,
  checkpoint: 'shoulder',
  relay: 4,
  lanceCooldownMs: 99999,
  ...over
})
const of = <T extends FightEvent['type']>(evs: FightEvent[], t: T) =>
  evs.filter((e): e is Extract<FightEvent, { type: T }> => e.type === t)

test('6th head hit starts overload, every platform up, relay lit at least 2 ring steps away', () => {
  const s: FightState = {
    ...initialState(),
    phase: 'final',
    bossHp: 0,
    introSeen: true,
    timerRunning: true,
    checkpoint: 'shoulder',
    coreHits: FINAL_CORE_HITS - 1,
    coreCycleMs: 0
  }
  const r = step(s, input({ playerPos: PLATFORM_POS[0], clickedHeadCore: true }), 16)
  assert.deepEqual(types(r.events), ['CoreHit', 'OverloadStarted', 'RelayLit'])
  assert.equal(r.state.phase, 'overload')
  assert.ok(r.state.platDownMs.every((d) => d === 0))
  assert.ok(r.state.relay !== null && ringDist(0, r.state.relay) >= 2)
})

test("lance locks the player's platform and hits only if still there", () => {
  const t = step(ov({ lanceCooldownMs: 0 }), on(2), 16)
  assert.deepEqual(of(t.events, 'LanceTelegraph'), [{ type: 'LanceTelegraph', platform: 2, second: false }])
  const stay = run(t.state, on(2), LANCE_TELEGRAPH_MS)
  assert.ok(of(stay.events, 'LanceFired').some((e) => e.platform === 2))
  assert.ok(of(stay.events, 'PlayerHit').some((e) => e.cause === 'lance'))
  assert.deepEqual(of(stay.events, 'PlatformDown'), [{ type: 'PlatformDown', platform: 2 }])
  assert.ok(stay.state.platDownMs[2] > 0)
  const moved = run(t.state, on(3), LANCE_TELEGRAPH_MS)
  assert.ok(of(moved.events, 'LanceFired').length === 1)
  assert.equal(of(moved.events, 'PlayerHit').length, 0)
})

test('a lance strike and the fall it causes cost one heart, not two', () => {
  const hit = run(ov({ lance: { platform: 2, remainingMs: 50 } }), on(2), 100)
  assert.equal(hit.state.hearts, 2)
  // the platform drops away: ~1.5 s in the air, then the floor
  const air = run(hit.state, input({ playerPos: { x: 24, y: 10, z: 10 } }), 1500)
  const land = step(air.state, input({ playerPos: { x: 24, y: 0, z: 10 } }), 16)
  assert.equal(land.state.hearts, 2)
  assert.ok(land.events.some((e) => e.type === 'Respawn' && e.checkpoint === 'shoulder'))
})

test('platform comes back after PLATFORM_DOWN_MS', () => {
  const down = Array(N).fill(0)
  down[2] = PLATFORM_DOWN_MS
  const r = run(ov({ platDownMs: down }), on(0), PLATFORM_DOWN_MS + 100)
  assert.deepEqual(of(r.events, 'PlatformUp'), [{ type: 'PlatformUp', platform: 2 }])
  assert.equal(r.state.platDownMs[2], 0)
})

test('never more than MAX_PLATFORMS_DOWN down', () => {
  const down = Array(N).fill(0)
  down[5] = down[6] = down[7] = 3000
  const r = step(ov({ platDownMs: down, lanceCooldownMs: 0 }), on(2), 16)
  assert.equal(of(r.events, 'LanceTelegraph').length, 0)
})

test('lance from deck or air targets the nearest up platform', () => {
  const s = ov({ lanceCooldownMs: 0 })
  const r = step(s, input({ playerPos: CHECKPOINT_POS.shoulder }), 16)
  const want = nearestPlatform(CHECKPOINT_POS.shoulder, s.platDownMs)
  assert.deepEqual(of(r.events, 'LanceTelegraph'), [{ type: 'LanceTelegraph', platform: want, second: false }])
})

test('relay charges only while standing on it; leaving resets', () => {
  let r = run(ov(), on(4), RELAY_CHARGE_MS - 100)
  assert.ok(r.state.relayChargeMs > 0)
  r = run(r.state, on(5), 16)
  assert.equal(r.state.relayChargeMs, 0)
  assert.equal(of(r.events, 'RelayFired').length, 0)
})

test('relay fires, next relay lights elsewhere', () => {
  const r = run(ov(), on(4), RELAY_CHARGE_MS + 50)
  assert.deepEqual(of(r.events, 'RelayFired'), [{ type: 'RelayFired', platform: 4, n: 1 }])
  const lit = of(r.events, 'RelayLit')
  assert.equal(lit.length, 1)
  assert.notEqual(lit[0].platform, 4)
  assert.ok(ringDist(4, lit[0].platform) >= 2)
  assert.equal(r.state.relaysFired, 1)
})

test('struck relay relights', () => {
  const r = run(ov({ lance: { platform: 4, remainingMs: 100 } }), on(4), 150)
  assert.deepEqual(of(r.events, 'PlatformDown'), [{ type: 'PlatformDown', platform: 4 }])
  const lit = of(r.events, 'RelayLit')
  assert.equal(lit.length, 1)
  assert.notEqual(lit[0].platform, 4)
  assert.equal(r.state.relayChargeMs, 0)
  assert.equal(of(r.events, 'RelayFired').length, 0)
})

test('third relay detonates: timer stops, lances stop, collapse after DETONATE_MS', () => {
  let r = run(ov({ relaysFired: 2, lance: { platform: 6, remainingMs: 1500 } }), on(4), RELAY_CHARGE_MS + 50)
  assert.deepEqual(of(r.events, 'RelayFired'), [{ type: 'RelayFired', platform: 4, n: 3 }])
  assert.equal(r.state.timerRunning, false)
  assert.equal(r.state.lance, null)
  const clock = r.state.elapsedMs
  r = run(r.state, on(4), DETONATE_MS - 100)
  assert.equal(r.state.phase, 'overload')
  assert.equal(of(r.events, 'PlayerHit').length, 0)
  assert.equal(of(r.events, 'LanceFired').length, 0)
  r = run(r.state, on(4), 200)
  assert.deepEqual(types(r.events), ['CoreDetonated', 'CollapseStarted'])
  assert.equal(r.state.phase, 'collapse')
  assert.equal(r.state.elapsedMs, clock)
})

test('fall in overload respawns at shoulder and keeps relays', () => {
  const r = step(ov({ relaysFired: 1 }), input({ playerPos: { x: 24, y: 0, z: 10 } }), 16)
  assert.ok(r.events.some((e) => e.type === 'Respawn' && e.checkpoint === 'shoulder'))
  assert.equal(r.state.relaysFired, 1)
})

test('after the first relay a second lance joins, never on the player platform', () => {
  const r = run(ov({ relaysFired: 1, lanceCooldownMs: 0 }), on(2), 2000)
  const second = of(r.events, 'LanceTelegraph').filter((e) => e.second)
  assert.ok(second.length >= 1)
  assert.ok(second.every((e) => e.platform !== 2))
})

test('ring: 12 platforms 14 m out, each turned to face the ring; platformAt tests the turned square', () => {
  assert.equal(N, 12)
  const p = PLATFORM_POS[1] // 30 degrees round the ring
  const at = (lx: number, lz: number) => ({
    x: p.x + lx * Math.cos(Math.PI / 6) + lz * Math.sin(Math.PI / 6),
    y: p.y,
    z: p.z - lx * Math.sin(Math.PI / 6) + lz * Math.cos(Math.PI / 6)
  })
  const up = Array(N).fill(0)
  assert.equal(platformAt(at(2.6, 2.6), up), 1) // a corner of the turned square
  assert.equal(platformAt(at(3.4, 0), up), null) // past its side
  assert.ok(Math.abs(Math.hypot(p.x - 24, p.z - 23.2) - 14) < 1e-9)
})
