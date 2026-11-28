import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, step, applyHit, pickPylon } from '../src/logic/fight.ts'
import {
  CORE_HITS,
  DRAIN_DELAY_MS,
  FIRST_ATTACK_DELAY_MS,
  INTRO_MS,
  PYLON_CHARGE_MS,
  PYLON_POS,
  PYLON_LAYOUTS,
  PYLON_RANGE_M,
  SHIELD_DOWN_MS,
  SPAWN_POS
} from '../src/logic/constants.ts'
import type { FightEvent, FightState } from '../src/logic/types.ts'
import { input, offset, run, types } from './helpers.ts'

// Phase-1 state; infinite invulnerability keeps attacks from interfering with pylon timing.
function p1(over: Partial<FightState> = {}): FightState {
  return {
    ...initialState(),
    phase: 'p1',
    timerRunning: true,
    introSeen: true,
    attackCooldownMs: FIRST_ATTACK_DELAY_MS,
    invulnMs: Number.POSITIVE_INFINITY,
    ...over
  }
}
const C = () => ({ charge: 1, charged: true })
const E = () => ({ charge: 0, charged: false })
const hold = (i: number) => input({ playerPos: PYLON_POS[i], holdingE: true })

test('entering arena from idle starts intro once', () => {
  let r = step(initialState(), input(), 100)
  assert.equal(r.state.phase, 'intro')
  assert.deepEqual(types(r.events), ['IntroStarted'])
  assert.equal(r.state.timerRunning, true)
  assert.equal(r.state.introSeen, true)
  r = step(r.state, input({ inArena: false, playerPos: SPAWN_POS }), 100)
  r = step(r.state, input(), 100)
  assert.ok(!types(r.events).includes('IntroStarted'))
})

test('outside arena idle stays idle', () => {
  const r = step(initialState(), input({ inArena: false, playerPos: SPAWN_POS }), 100)
  assert.equal(r.state.phase, 'idle')
  assert.equal(r.state.timerRunning, false)
})

test('intro lasts 3 s then fight starts', () => {
  const s = step(initialState(), input(), 100).state
  let r = run(s, input(), INTRO_MS - 100)
  assert.equal(r.state.phase, 'intro')
  r = run(r.state, input(), 100)
  assert.equal(r.state.phase, 'p1')
  assert.ok(types(r.events).includes('FightStarted'))
  assert.equal(r.state.attackCooldownMs, FIRST_ATTACK_DELAY_MS)
})

test('charging a pylon takes 2.0 s in round 1', () => {
  let r = run(p1(), hold(0), PYLON_CHARGE_MS[1] - 1)
  assert.equal(r.state.pylons[0].charged, false)
  r = run(r.state, hold(0), 1)
  assert.equal(r.state.pylons[0].charged, true)
  assert.deepEqual(
    r.events.filter((e) => e.type === 'PylonCharged'),
    [{ type: 'PylonCharged', index: 0 }]
  )
})

test('round 2 charge time is 2.5 s', () => {
  let r = run(p1({ round: 2 }), hold(0), PYLON_CHARGE_MS[2] - 1)
  assert.equal(r.state.pylons[0].charged, false)
  r = run(r.state, hold(0), 1)
  assert.equal(r.state.pylons[0].charged, true)
})

test('releasing E resets progress', () => {
  let r = run(p1(), hold(0), 1500)
  assert.ok(r.state.pylons[0].charge > 0)
  r = run(r.state, input({ playerPos: PYLON_POS[0] }), 100)
  assert.equal(r.state.pylons[0].charge, 0)
})

test('leaving range resets progress', () => {
  let r = run(p1(), hold(0), 1500)
  r = run(r.state, input({ playerPos: offset(PYLON_POS[0], PYLON_RANGE_M + 0.5), holdingE: true }), 100)
  assert.equal(r.state.pylons[0].charge, 0)
})

test('only nearest uncharged pylon charges', () => {
  // Plan geometry puts pylons ~24 m apart, so overlap is tested on the pure picker with synthetic positions.
  const positions = [
    { x: 0, y: 0, z: 0 },
    { x: 4, y: 0, z: 0 },
    { x: 40, y: 0, z: 0 }
  ]
  const p = { x: 2.5, y: 0, z: 0 } // 2.5 m from pylon 0, 1.5 m from pylon 1
  assert.equal(pickPylon(p, [E(), E(), E()], positions), 1)
  assert.equal(pickPylon(p, [E(), C(), E()], positions), 0)
  assert.equal(pickPylon({ x: 20, y: 0, z: 0 }, [E(), E(), E()], positions), null)
  // and through step: only the target pylon gains charge
  const r = run(p1(), hold(1), 500)
  assert.deepEqual(
    r.state.pylons.map((y) => y.charge > 0),
    [false, true, false]
  )
})

test('third pylon breaks the shield for 6 s', () => {
  const r = run(p1({ pylons: [C(), C(), E()] }), hold(2), PYLON_CHARGE_MS[1])
  assert.ok(types(r.events).includes('ShieldBroken'))
  assert.equal(r.state.shieldDownMs, SHIELD_DOWN_MS)
})

test('chest click with shield down hits boss and resets pylons', () => {
  const s = p1({ pylons: [C(), C(), C()], shieldDownMs: SHIELD_DOWN_MS, coreHits: CORE_HITS - 1 })
  const r = step(s, input({ clickedChestCore: true }), 16)
  assert.equal(r.state.bossHp, 3)
  assert.deepEqual(
    r.events.find((e) => e.type === 'BossHit'),
    { type: 'BossHit', hp: 3 }
  )
  assert.ok(types(r.events).includes('ShieldRestored'))
  assert.ok(r.state.pylons.every((y) => !y.charged && y.charge === 0))
  assert.equal(r.state.round, 2)
  assert.equal(r.state.shieldDownMs, 0)
})

test('chest click with shield up gives Shielded and no damage', () => {
  const r = step(p1(), input({ clickedChestCore: true }), 16)
  assert.equal(r.state.bossHp, 4)
  assert.deepEqual(types(r.events), ['Shielded'])
})

test('two chest clicks in one window cost 1 hp', () => {
  const s = p1({ pylons: [C(), C(), C()], shieldDownMs: SHIELD_DOWN_MS, coreHits: CORE_HITS - 1 })
  let r = step(s, input({ clickedChestCore: true }), 16)
  r = step(r.state, input(), 16)
  r = step(r.state, input({ clickedChestCore: true }), 16)
  assert.equal(r.state.bossHp, 3)
})

test('window expiry restores shield without damage', () => {
  const s = p1({ pylons: [C(), C(), C()], shieldDownMs: SHIELD_DOWN_MS })
  const r = run(s, input(), SHIELD_DOWN_MS)
  assert.ok(types(r.events).includes('ShieldRestored'))
  assert.ok(r.state.pylons.every((y) => !y.charged))
  assert.equal(r.state.bossHp, 4)
  assert.equal(r.state.shieldDownMs, 0)
})

test('round 2 drains exactly once', () => {
  const s = p1({ round: 2, pylons: [C(), E(), E()], lastChargedIndex: 0 })
  let r = run(s, hold(1), PYLON_CHARGE_MS[2])
  assert.deepEqual(
    r.events.filter((e) => e.type === 'DrainTelegraph'),
    [{ type: 'DrainTelegraph', index: 1 }]
  )
  r = run(r.state, input({ playerPos: PYLON_POS[1] }), DRAIN_DELAY_MS - 100)
  assert.ok(!types(r.events).includes('PylonDrained'))
  r = run(r.state, input({ playerPos: PYLON_POS[1] }), 100)
  assert.deepEqual(
    r.events.filter((e) => e.type === 'PylonDrained'),
    [{ type: 'PylonDrained', index: 1 }]
  )
  assert.deepEqual(r.state.pylons[1], E())
  r = run(r.state, hold(1), PYLON_CHARGE_MS[2] + DRAIN_DELAY_MS + 500)
  assert.equal(r.state.pylons[1].charged, true)
  assert.ok(!types(r.events).includes('DrainTelegraph'))
  assert.ok(!types(r.events).includes('PylonDrained'))
})

test('round 1 never drains', () => {
  const r = run(p1({ pylons: [C(), E(), E()] }), hold(1), PYLON_CHARGE_MS[1] + DRAIN_DELAY_MS)
  assert.ok(!types(r.events).includes('DrainTelegraph'))
  assert.equal(r.state.pylons[1].charged, true)
})

test('death while shield is down ends the window', () => {
  const s = p1({ pylons: [C(), C(), C()], shieldDownMs: 3000, hearts: 1, invulnMs: 0 })
  const ev: FightEvent[] = []
  applyHit(s, ev)
  assert.equal(s.shieldDownMs, 0)
  assert.ok(s.pylons.every((y) => !y.charged && y.charge === 0))
  assert.ok(types(ev).includes('ShieldRestored'))
})

test('death resets unfinished pylon charge but keeps charged pylons', () => {
  const s = p1({ pylons: [C(), { charge: 0.5, charged: false }, E()], hearts: 1, invulnMs: 0 })
  applyHit(s, [])
  assert.deepEqual(s.pylons, [C(), E(), E()])
})

test('shield returning moves the pylons to the next layout, and only those count', async () => {
  const { chargePrompt } = await import('../src/logic/hud.ts')
  const s = { ...initialState(), phase: 'p1' as const, timerRunning: true, introSeen: true, attackCooldownMs: 1e9 }
  const open = { ...s, shieldDownMs: 50, pylons: s.pylons.map(() => ({ charge: 1, charged: true })) }
  let r = step(open, input(), 100)
  assert.deepEqual(r.events.filter((e) => e.type === 'PylonsMoved'), [{ type: 'PylonsMoved', from: 0, to: 1 }])
  assert.equal(r.state.pylonLayout, 1)
  // Old spot does nothing now; the new spot charges and shows the prompt first.
  assert.equal(chargePrompt(r.state, PYLON_LAYOUTS[0][0], true), '')
  assert.equal(chargePrompt(r.state, PYLON_LAYOUTS[1][0], true), 'Hold E to charge the pylon')
  r = step(r.state, input({ playerPos: PYLON_LAYOUTS[1][0], holdingE: true }), 100)
  assert.ok(r.state.pylons[0].charge > 0)
  assert.equal(chargePrompt(r.state, PYLON_LAYOUTS[1][0], true), '')
})

test('every pylon layout sits inside the arena with pylons well apart', () => {
  for (const layout of PYLON_LAYOUTS) {
    assert.equal(layout.length, 3)
    for (const p of layout) assert.ok(Math.hypot(p.x - 24, p.z - 24) < 30 - 2)
    for (let i = 0; i < 3; i++)
      for (let j = i + 1; j < 3; j++) assert.ok(Math.hypot(layout[i].x - layout[j].x, layout[i].z - layout[j].z) > 12)
  }
})
