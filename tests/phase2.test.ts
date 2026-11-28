import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, step } from '../src/logic/fight.ts'
import { inBox } from '../src/logic/hazards.ts'
import {
  ARENA_CENTER,
  ARM_PERIOD_MS,
  ARM_SWEEP_MS,
  ARM_TELEGRAPH_MS,
  ARM_ZONE,
  ASSIST_FACTOR,
  CHECKPOINT_POS,
  CORE_HITS,
  FOOT_SAFE_POS,
  FOOT_SAFE_RADIUS_M,
  INVULN_MS,
  SHIELD_DOWN_MS,
  STEAM_OFF_MS,
  STEAM_ON_MS,
  STEAM_ZONES,
  TRANSFORM_MS,
  VENT_CHARGE_MS,
  VENT_PLATE_POS,
  FLOOR_GRACE_MS
} from '../src/logic/constants.ts'
import type { FightState, Vec3 } from '../src/logic/types.ts'
import { input, offset, run, types } from './helpers.ts'

const SAFE: Vec3 = { ...FOOT_SAFE_POS, y: 0 }
const FLOOR: Vec3 = offset(ARENA_CENTER, -10) // grounded, inside arena, far from the foot ring
const DECK: Vec3 = { x: 24, y: 17.2, z: 27 } // back deck, inside the arm sweep
const charged = () => [0, 1, 2].map(() => ({ charge: 1, charged: true }))

function p2(over: Partial<FightState> = {}): FightState {
  return {
    ...initialState(),
    phase: 'p2',
    timerRunning: true,
    introSeen: true,
    bossHp: 2,
    round: 2,
    checkpoint: 'foot',
    ...over
  }
}
const at = (p: Vec3, over: Record<string, unknown> = {}) => input({ playerPos: p, ...over })
const respawns = (ev: { type: string }[]) => ev.filter((e) => e.type === 'Respawn')

test('hp 2 starts transform once', () => {
  const s: FightState = {
    ...initialState(),
    phase: 'p1',
    timerRunning: true,
    introSeen: true,
    bossHp: 3,
    round: 2,
    pylons: charged(),
    shieldDownMs: SHIELD_DOWN_MS,
    deathsInPhase: 2,
    assist: true,
    coreHits: CORE_HITS - 1
  }
  let r = step(s, input({ clickedChestCore: true }), 16)
  assert.equal(r.state.bossHp, 2)
  assert.equal(r.state.phase, 'transform')
  assert.equal(r.state.checkpoint, 'foot')
  assert.deepEqual(
    types(r.events).filter((t) => t === 'TransformStarted'),
    ['TransformStarted']
  )
  assert.deepEqual(respawns(r.events), []) // no teleport: the player walks to the hand
  // grounded on the floor during the transform: no damage, no second start
  const t = run(r.state, at(FLOOR, { clickedChestCore: true }), TRANSFORM_MS - 100)
  assert.ok(!types(t.events).includes('PlayerHit'))
  assert.ok(!types(t.events).includes('TransformStarted'))
  assert.equal(t.state.phase, 'transform')
  r = run(t.state, at(SAFE), 100)
  assert.ok(types(r.events).includes('TransformEnded'))
  assert.equal(r.state.phase, 'p2')
  assert.equal(r.state.deathsInPhase, 0)
  assert.equal(r.state.assist, false)
})

test('foot checkpoint is on the safe ring', () => {
  assert.ok(
    Math.hypot(CHECKPOINT_POS.foot.x - FOOT_SAFE_POS.x, CHECKPOINT_POS.foot.z - FOOT_SAFE_POS.z) <= FOOT_SAFE_RADIUS_M
  )
})

test('floor damage only after transform', () => {
  const t = run({ ...p2(), phase: 'transform' }, at(FLOOR), 500)
  assert.ok(!types(t.events).includes('PlayerHit'))
  const r = step(p2(), at(FLOOR), 16)
  assert.ok(types(r.events).includes('PlayerHit'))
  assert.deepEqual(respawns(r.events), [{ type: 'Respawn', checkpoint: 'foot', at: CHECKPOINT_POS.foot }])
  assert.equal(r.state.hearts, 2)
})

test('safe ring is safe', () => {
  const r = run(p2(), at(offset(SAFE, FOOT_SAFE_RADIUS_M - 0.5)), 1000)
  assert.ok(!types(r.events).includes('PlayerHit'))
})

test('airborne above the floor is safe', () => {
  const r = run(p2(), at({ ...FLOOR, y: 3 }), 1000)
  assert.ok(!types(r.events).includes('PlayerHit'))
})

test('vent charges only while steam is off', () => {
  const plate = at(VENT_PLATE_POS[0], { holdingE: true })
  const god = { invulnMs: Number.POSITIVE_INFINITY }
  let r = run(p2({ ...god, steamOn: true, steamCycleMs: STEAM_OFF_MS }), plate, VENT_CHARGE_MS)
  assert.equal(r.state.vents[0].progress, 0)
  r = run(p2(god), plate, VENT_CHARGE_MS)
  assert.deepEqual(
    r.events.filter((e) => e.type === 'VentBroken'),
    [{ type: 'VentBroken', index: 0 }]
  )
  assert.equal(r.state.bossHp, 1)
  assert.equal(r.state.vents[0].broken, true)
})

test('releasing E resets vent progress', () => {
  const god = { invulnMs: Number.POSITIVE_INFINITY }
  let r = run(p2(god), at(VENT_PLATE_POS[0], { holdingE: true }), 1000)
  assert.ok(r.state.vents[0].progress > 0)
  r = step(r.state, at(VENT_PLATE_POS[0]), 100)
  assert.equal(r.state.vents[0].progress, 0)
})

test('steam cycle 2 s on, 3 s off', () => {
  const pos = at(SAFE)
  let r = run(p2(), pos, STEAM_OFF_MS - 100)
  assert.equal(r.state.steamOn, false)
  r = run(r.state, pos, 100)
  assert.deepEqual(
    types(r.events).filter((t) => t.startsWith('Steam')),
    ['SteamOn']
  )
  r = run(r.state, pos, STEAM_ON_MS - 100)
  assert.equal(r.state.steamOn, true)
  r = run(r.state, pos, 100)
  assert.deepEqual(
    types(r.events).filter((t) => t.startsWith('Steam')),
    ['SteamOff']
  )
  r = run(r.state, pos, STEAM_OFF_MS)
  assert.ok(types(r.events).includes('SteamOn'))
})

test('steam hits player inside zone while on', () => {
  const inZone = VENT_PLATE_POS[0]
  assert.ok(inBox(inZone, STEAM_ZONES[0]))
  const off = step(p2(), at(inZone), 16)
  assert.ok(!types(off.events).includes('PlayerHit'))
  const on = step(p2({ steamOn: true, steamCycleMs: STEAM_OFF_MS }), at(inZone), 16)
  assert.ok(types(on.events).includes('PlayerHit'))
})

test('broken vent stops its steam', () => {
  const s = p2({
    steamOn: true,
    steamCycleMs: STEAM_OFF_MS,
    vents: [
      { progress: 1, broken: true },
      { progress: 0, broken: false }
    ]
  })
  const r = step(s, at(VENT_PLATE_POS[0]), 16)
  assert.ok(!types(r.events).includes('PlayerHit'))
})

test('vent 1 sets shoulder checkpoint', () => {
  const god = { invulnMs: Number.POSITIVE_INFINITY }
  let r = run(p2(god), at(VENT_PLATE_POS[0], { holdingE: true }), VENT_CHARGE_MS)
  assert.ok(r.events.some((e) => e.type === 'CheckpointReached' && e.checkpoint === 'shoulder'))
  assert.equal(r.state.checkpoint, 'shoulder')
  r = step({ ...r.state, invulnMs: 0, hearts: 1 }, at(FLOOR), 16)
  assert.ok(types(r.events).includes('PlayerDied'))
  assert.deepEqual(respawns(r.events), [{ type: 'Respawn', checkpoint: 'shoulder', at: CHECKPOINT_POS.shoulder }])
})

test('arm cycle', () => {
  const pos = at(SAFE)
  let r = run(p2(), pos, ARM_PERIOD_MS - ARM_TELEGRAPH_MS - 100)
  assert.ok(!types(r.events).includes('ArmTelegraph'))
  r = run(r.state, pos, 100)
  assert.ok(types(r.events).includes('ArmTelegraph'))
  r = run(r.state, pos, ARM_TELEGRAPH_MS - 100)
  assert.ok(!types(r.events).includes('ArmSweep'))
  r = run(r.state, pos, 100)
  assert.ok(types(r.events).includes('ArmSweep'))
  assert.equal(r.state.armState, 'sweep')
  // the blade starts at the +x edge of the deck: standing there -> hit; across the deck -> not yet
  const edge = { ...DECK, x: ARM_ZONE.max.x - 0.5 }
  assert.ok(inBox(edge, ARM_ZONE))
  assert.ok(types(step(r.state, at(edge), 16).events).includes('PlayerHit'))
  const far = { ...DECK, x: ARM_ZONE.min.x + 0.5 }
  assert.ok(!types(step(r.state, at(far), 16).events).includes('PlayerHit'))
  // ...until the blade gets there near the end of the sweep
  const late = run(r.state, at(far), ARM_SWEEP_MS - 80)
  assert.ok(late.events.some((e) => e.type === 'PlayerHit' && e.cause === 'arm'))
  // sweep lasts ARM_SWEEP_MS
  r = run(r.state, pos, ARM_SWEEP_MS - 100)
  assert.equal(r.state.armState, 'sweep')
  r = run(r.state, pos, 100)
  assert.equal(r.state.armState, 'idle')
  const miss = step(r.state, at(edge), 16)
  assert.ok(!types(miss.events).includes('PlayerHit'))
})

test('respawn grants invulnerability during an active sweep', () => {
  const s = p2({
    checkpoint: 'shoulder',
    hearts: 1,
    armState: 'sweep',
    armCycleMs: 0,
    vents: [
      { progress: 1, broken: true },
      { progress: 0, broken: false }
    ],
    bossHp: 1
  })
  const shoulder = at({ ...DECK, x: ARM_ZONE.max.x - 0.5 }) // where the blade starts
  let r = step(s, shoulder, 16)
  assert.ok(types(r.events).includes('PlayerDied'))
  assert.equal(r.state.invulnMs, INVULN_MS)
  r = run(r.state, shoulder, INVULN_MS - 100)
  assert.equal(r.state.armState, 'sweep')
  assert.ok(!types(r.events).includes('PlayerHit'))
})

test('broken vents stay broken after death', () => {
  const s = p2({
    hearts: 1,
    bossHp: 1,
    checkpoint: 'shoulder',
    vents: [
      { progress: 1, broken: true },
      { progress: 0.5, broken: false }
    ]
  })
  const r = step(s, at(FLOOR), 16)
  assert.ok(types(r.events).includes('PlayerDied'))
  assert.deepEqual(r.state.vents, [
    { progress: 1, broken: true },
    { progress: 0, broken: false }
  ])
  assert.equal(r.state.bossHp, 1)
})

test('assist in phase 2 slows the arm by 1.25', () => {
  const pos = at(SAFE)
  let r = run(p2({ assist: true }), pos, ARM_PERIOD_MS)
  assert.ok(!types(r.events).includes('ArmSweep'))
  r = run(r.state, pos, ARM_PERIOD_MS * ASSIST_FACTOR - ARM_PERIOD_MS)
  assert.ok(types(r.events).includes('ArmSweep'))
})

test('leaving the arena pauses phase 2 hazards', () => {
  const r = run(p2(), at(FLOOR, { inArena: false }), 10000)
  assert.deepEqual(r.events, [])
})

test('after the transform the floor stays safe for FLOOR_GRACE_MS, then goes live', () => {
  const s = { ...p2(), floorLiveInMs: FLOOR_GRACE_MS }
  const early = run(s, at(FLOOR), FLOOR_GRACE_MS - 200)
  assert.ok(!types(early.events).includes('PlayerHit'))
  const live = run(early.state, at(FLOOR), 400)
  assert.ok(types(live.events).includes('FloorLive'))
  assert.ok(live.events.some((e) => e.type === 'PlayerHit' && e.cause === 'floor'))
})
