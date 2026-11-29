import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, step } from '../src/logic/fight.ts'
import {
  BOSS_ORIGIN,
  CHECKPOINT_POS,
  CORE_HITS,
  CORE_OPEN_MS,
  FINAL_CORE_HITS,
  SMASH_DELAY_MS,
  SMASH_EVERY_MS,
  FIRST_ATTACK_DELAY_MS,
  SHIELD_DOWN_MS,
  SHRUG_MS,
  SLAM_DELAY_MS,
  STEADY_MS
} from '../src/logic/constants.ts'
import type { FightEvent, FightState, Vec3 } from '../src/logic/types.ts'
import { input, run, types } from './helpers.ts'

function p1(over: Partial<FightState> = {}): FightState {
  return { ...initialState(), phase: 'p1', timerRunning: true, introSeen: true, attackCooldownMs: 1e9, ...over }
}
const C = () => ({ charge: 1, charged: true })
const ON_HEAD: Vec3 = { x: BOSS_ORIGIN.x, y: 16, z: BOSS_ORIGIN.z }
const causes = (ev: FightEvent[]) => ev.flatMap((e) => (e.type === 'PlayerHit' ? [e.cause] : []))

// (1) Hitbox: the slam is a floor attack.
test('slam aims at the floor under the player and misses a player standing on the boss', () => {
  const s = p1({ nextAttack: 'slam', attackCooldownMs: 0 })
  const tele = step(s, input({ playerPos: ON_HEAD }), 16)
  const e = tele.events.find((x) => x.type === 'AttackTelegraph')
  assert.ok(e && e.type === 'AttackTelegraph' && e.at.y === 0)
  const r = run(tele.state, input({ playerPos: ON_HEAD }), SLAM_DELAY_MS + 100)
  assert.ok(types(r.events).includes('AttackFired'))
  assert.equal(causes(r.events).length, 0)
})

test('slam still hits a grounded player inside its circle, cause slam', () => {
  const at = { x: 24, y: 0, z: 10 }
  const r = step(p1({ slam: { at, remainingMs: 10 } }), input({ playerPos: { ...at, y: 0.1 } }), 16)
  assert.deepEqual(causes(r.events), ['slam'])
})

// (1) Standing on the seated boss in phase 1 is not a safe spot: it shrugs you off, no damage.
test('phase 1: standing on the boss gets shrugged off to the arena checkpoint after a warning', () => {
  const r = run(p1(), input({ playerPos: ON_HEAD }), SHRUG_MS + 200)
  const t = types(r.events)
  assert.ok(t.indexOf('ShrugTelegraph') >= 0 && t.indexOf('ShruggedOff') > t.indexOf('ShrugTelegraph'))
  assert.ok(r.events.some((e) => e.type === 'Respawn' && e.at === CHECKPOINT_POS.arena))
  assert.equal(causes(r.events).length, 0)
  assert.equal(r.state.hearts, 3)
})

test('phase 1: stepping off the boss before the shrug cancels it', () => {
  let r = run(p1(), input({ playerPos: ON_HEAD }), SHRUG_MS / 2)
  r = run(r.state, input({ playerPos: CHECKPOINT_POS.arena }), SHRUG_MS)
  assert.ok(!types(r.events).includes('ShruggedOff'))
})

// (2) Every hit names its cause so the HUD can say what hit you.
test('ring hit carries cause ring', () => {
  const p = { x: 24 + 10, y: 0, z: 24 }
  const r = step(p1({ ring: { radius: 9.95 }, attackCooldownMs: FIRST_ATTACK_DELAY_MS }), input({ playerPos: p }), 16)
  assert.deepEqual(causes(r.events), ['ring'])
})

// (3) Arc gauntlet: the chest core needs CORE_HITS bolts in one shield window.
test('chest core takes CORE_HITS bolts per window; fewer do no damage', () => {
  let s = p1({ pylons: [C(), C(), C()], shieldDownMs: SHIELD_DOWN_MS })
  const all: FightEvent[] = []
  for (let i = 0; i < CORE_HITS - 1; i++) {
    const r = step(s, input({ clickedChestCore: true }), 16)
    s = r.state
    all.push(...r.events)
  }
  assert.equal(s.bossHp, 4)
  assert.deepEqual(
    all.flatMap((e) => (e.type === 'CoreHit' ? [e.hits] : [])),
    Array.from({ length: CORE_HITS - 1 }, (_, i) => i + 1)
  )
  const r = step(s, input({ clickedChestCore: true }), 16)
  assert.equal(r.state.bossHp, 3)
  assert.ok(types(r.events).includes('BossHit'))
  assert.equal(r.state.coreHits, 0)
})

test('window expiry clears partial core damage', () => {
  let r = step(p1({ pylons: [C(), C(), C()], shieldDownMs: 50 }), input({ clickedChestCore: true }), 16)
  assert.equal(r.state.coreHits, 1)
  r = run(r.state, input(), 100)
  assert.equal(r.state.coreHits, 0)
  assert.ok(types(r.events).includes('ShieldRestored'))
})

test('bolts on a shielded core do not count', () => {
  const r = step(p1(), input({ clickedChestCore: true }), 16)
  assert.equal(r.state.coreHits, 0)
  assert.deepEqual(types(r.events), ['Shielded'])
})

test('head core takes FINAL_CORE_HITS bolts before the overload', () => {
  assert.equal(FINAL_CORE_HITS, 6)
  let s: FightState = { ...initialState(), phase: 'final', bossHp: 0, timerRunning: true, introSeen: true }
  for (let i = 0; i < FINAL_CORE_HITS - 1; i++)
    s = step({ ...s, coreCycleMs: 0 }, input({ clickedHeadCore: true }), 16).state
  assert.equal(s.phase, 'final')
  const r = step(s, input({ clickedHeadCore: true }), 16)
  assert.equal(r.state.phase, 'overload')
})

// (4) Last stand: the head core seals in a cycle, and the free hand smashes where the player stands.
test('a sealed head core deflects bolts; the open one counts', () => {
  const s: FightState = { ...initialState(), phase: 'final', bossHp: 0, timerRunning: true, introSeen: true }
  const sealed = step({ ...s, coreCycleMs: CORE_OPEN_MS + 100 }, input({ clickedHeadCore: true }), 16)
  assert.deepEqual(
    sealed.events.filter((e) => e.type.startsWith('Core')).map((e) => e.type),
    ['CoreDeflected']
  )
  assert.equal(sealed.state.coreHits, 0)
  const open = step({ ...s, coreCycleMs: 0 }, input({ clickedHeadCore: true }), 16)
  assert.equal(open.state.coreHits, 1)
  const edge = step({ ...s, coreCycleMs: CORE_OPEN_MS - 10 }, input(), 20)
  assert.ok(edge.events.some((e) => e.type === 'CoreSealed'))
})

test('final smash lands where the player stood when it was telegraphed', () => {
  const deck = { x: 24, y: 17, z: 28 }
  const s: FightState = {
    ...initialState(),
    phase: 'final',
    bossHp: 0,
    timerRunning: true,
    introSeen: true,
    smashCooldownMs: 0,
    lastY: deck.y,
    steadyMs: STEADY_MS
  }
  const r = step(s, input({ playerPos: deck }), 16)
  assert.deepEqual(
    r.events.filter((e) => e.type === 'AttackTelegraph'),
    [{ type: 'AttackTelegraph', attack: 'smash', at: deck }]
  )
  const stay = run(r.state, input({ playerPos: deck }), SMASH_DELAY_MS + 50)
  assert.deepEqual(causes(stay.events), ['smash'])
  const away = run(r.state, input({ playerPos: { ...deck, x: deck.x + 3 } }), SMASH_DELAY_MS + 50)
  assert.equal(causes(away.events).length, 0)
  assert.ok(away.state.smashCooldownMs > SMASH_EVERY_MS - 200)
})

test('final smash waits for a jump to land, then locks on the deck, not the air', () => {
  const deck = { x: 24, y: 17, z: 28 }
  let s: FightState = {
    ...initialState(),
    phase: 'final',
    bossHp: 0,
    timerRunning: true,
    introSeen: true,
    smashCooldownMs: 0,
    lastY: deck.y
  }
  const telegraphs: FightEvent[] = []
  // jump arc: up 1.2 m and back down over ~600 ms, then stand still
  for (let t = 16; t <= 600; t += 16) {
    const y = deck.y + 1.2 * Math.sin((Math.PI * t) / 600)
    const r = step(s, input({ playerPos: { ...deck, y } }), 16)
    telegraphs.push(...r.events.filter((e) => e.type === 'AttackTelegraph'))
    s = r.state
  }
  assert.deepEqual(telegraphs, [])
  const landed = run(s, input({ playerPos: deck }), STEADY_MS + 150) // first frame on the deck resets the hold
  assert.deepEqual(
    landed.events.filter((e) => e.type === 'AttackTelegraph'),
    [{ type: 'AttackTelegraph', attack: 'smash', at: deck }]
  )
})
