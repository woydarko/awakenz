import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, step } from '../src/logic/fight.ts'
import {
  ARENA_CENTER,
  COLLAPSE_MS,
  CORE_HITS,
  FINAL_CORE_HITS,
  FOOT_SAFE_POS,
  platformPos,
  PYLON_LAYOUTS,
  SPAWN_POS,
  STEAM_OFF_MS,
  VENT_PLATE_POS
} from '../src/logic/constants.ts'
import type { FightState, FrameInput, Phase } from '../src/logic/types.ts'
import { input, offset, run, types } from './helpers.ts'

const FLOOR = offset(ARENA_CENTER, -10)
const SAFE = { ...FOOT_SAFE_POS, y: 0 }
const broken = () => ({ progress: 1, broken: true })

function at(phase: Phase, over: Partial<FightState> = {}): FightState {
  return { ...initialState(), phase, timerRunning: true, introSeen: true, round: 2, checkpoint: 'shoulder', ...over }
}

test('second vent goes straight to the overload (no head-core shooting)', () => {
  const s = at('p2', {
    bossHp: 1,
    vents: [broken(), { progress: 0, broken: false }],
    invulnMs: Number.POSITIVE_INFINITY
  })
  const r = run(s, input({ playerPos: VENT_PLATE_POS[1], holdingE: true }), 1500)
  assert.equal(r.state.bossHp, 0)
  assert.equal(r.state.phase, 'overload')
  const t = types(r.events)
  assert.ok(t.indexOf('FinalStarted') >= 0 && t.indexOf('FinalStarted') < t.indexOf('OverloadStarted'))
  assert.ok(t.includes('RelayLit'))
})

test('final keeps the deck sweep and the smash, but no steam (both vents are broken)', () => {
  const s = at('final', { bossHp: 0, vents: [broken(), broken()], steamCycleMs: STEAM_OFF_MS - 100 })
  const r = run(s, input({ playerPos: SAFE }), 10000)
  assert.ok(types(r.events).includes('ArmSweep'))
  assert.ok(types(r.events).includes('AttackTelegraph'))
  assert.ok(!r.events.some((e) => e.type === 'PlayerHit' && e.cause === 'steam'))
})

test('head click only counts in final', () => {
  const s = at('p2', { bossHp: 1, vents: [broken(), { progress: 0, broken: false }] })
  const r = step(s, input({ playerPos: SAFE, clickedHeadCore: true }), 16)
  assert.equal(r.state.phase, 'p2')
  assert.equal(r.state.bossHp, 1)
  assert.deepEqual(r.events, [])
})

test('last head hit starts the overload, not the collapse', () => {
  const s = at('final', { bossHp: 0, vents: [broken(), broken()], coreHits: FINAL_CORE_HITS - 1 })
  const r = step(s, input({ clickedHeadCore: true }), 50)
  assert.deepEqual(types(r.events), ['CoreHit', 'OverloadStarted', 'RelayLit'])
  assert.equal(r.state.phase, 'overload')
  assert.equal(r.state.timerRunning, true)
})

test('detonation starts collapse then victory; the clock stays stopped from the third relay', () => {
  const s = at('overload', {
    bossHp: 0,
    elapsedMs: 200000,
    deaths: 2,
    relaysFired: 3,
    detonateMs: 50,
    timerRunning: false
  })
  let r = step(s, input(), 50)
  assert.deepEqual(types(r.events), ['CoreDetonated', 'CollapseStarted'])
  assert.equal(r.state.phase, 'collapse')
  r = run(r.state, input(), COLLAPSE_MS - 100)
  assert.equal(r.state.phase, 'collapse')
  r = run(r.state, input(), 100)
  assert.equal(r.state.phase, 'victory')
  assert.deepEqual(r.events, [{ type: 'Victory', timeMs: 200000, deaths: 2 }])
})

test('double head click emits one overload start', () => {
  const s = at('final', { bossHp: 0, vents: [broken(), broken()], coreHits: FINAL_CORE_HITS - 1 })
  const click = input({ clickedHeadCore: true })
  const r1 = step(s, click, 16)
  const r2 = step(r1.state, click, 16)
  assert.equal(types([...r1.events, ...r2.events]).filter((t) => t === 'OverloadStarted').length, 1)
})

test('Play Again in victory resets', () => {
  const s = at('victory', { bossHp: 0, timerRunning: false, deaths: 3, elapsedMs: 123456 })
  const r = step(s, input({ playAgain: true }), 16)
  assert.deepEqual(r.events, [{ type: 'Reset' }, { type: 'Respawn', checkpoint: 'arena', at: SPAWN_POS }])
  assert.deepEqual(r.state, initialState())
})

test('Play Again outside victory is ignored', () => {
  for (const phase of ['p1', 'final', 'collapse'] as const) {
    const r = step(at(phase), input({ playAgain: true, playerPos: SAFE }), 16)
    assert.ok(!types(r.events).includes('Reset'), phase)
  }
})

test('full golden path', () => {
  let s = initialState()
  const phases: Phase[] = []
  const frame = (inp: FrameInput) => {
    s = step(s, inp, 100).state
    if (phases[phases.length - 1] !== s.phase && s.phase !== 'idle') phases.push(s.phase)
  }
  const until = (done: () => boolean, inp: () => FrameInput) => {
    for (let i = 0; i < 5000 && !done(); i++) frame(inp())
    assert.ok(done(), `stuck in ${s.phase}`)
  }
  until(
    () => s.phase === 'p1',
    () => input()
  )
  while (s.phase === 'p1') {
    until(
      () => s.shieldDownMs > 0 || s.phase !== 'p1',
      () => {
        const i = s.pylons.findIndex((p) => !p.charged)
        return input({ playerPos: PYLON_LAYOUTS[s.pylonLayout][i < 0 ? 0 : i], holdingE: true })
      }
    )
    for (let i = 0; i < CORE_HITS && s.phase === 'p1' && s.shieldDownMs > 0; i++)
      frame(input({ clickedChestCore: true }))
  }
  until(
    () => s.phase === 'p2',
    () => input({ playerPos: SAFE })
  )
  until(
    () => s.phase !== 'p2',
    () => {
      const i = s.vents.findIndex((v) => !v.broken)
      return input({ playerPos: VENT_PLATE_POS[i < 0 ? 0 : i], holdingE: true })
    }
  )
  until(
    () => s.phase !== 'final',
    () => input({ playerPos: SAFE, clickedHeadCore: true })
  )
  // Overload: stand on whichever relay is lit (a lance may knock it out and relight it elsewhere).
  until(
    () => s.phase !== 'overload',
    () => input({ playerPos: s.relay === null ? SAFE : platformPos(s.relay, s.platLevel[s.relay]) })
  )
  until(
    () => s.phase === 'victory',
    () => input({ playerPos: SAFE })
  )
  assert.deepEqual(phases, ['intro', 'p1', 'transform', 'p2', 'overload', 'collapse', 'victory'])
  assert.equal(s.bossHp, 0)
})
