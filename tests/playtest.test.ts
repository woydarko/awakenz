// Regression tests for the Task 8 in-world findings (docs/TESTING.md, 2026-11-25 23:32).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, step } from '../src/logic/fight.ts'
import { dist2d, inBox } from '../src/logic/hazards.ts'
import { objectiveText, phaseLabel } from '../src/logic/hud.ts'
import {
  ARENA_CENTER,
  ARENA_RADIUS_M,
  BOSS_ORIGIN,
  FOOT_SAFE_POS,
  FOOT_SAFE_RADIUS_M,
  ARM_ZONE,
  CHECKPOINT_POS,
  INVULN_MS,
  PYLON_LAYOUTS,
  PYLON_RANGE_M,
  SHOULDER_ZONE,
  STEAM_OFF_MS,
  STEAM_ON_MS,
  STEAM_TELEGRAPH_MS,
  STEAM_ZONES,
  VENT_CHARGE_MS,
  VENT_PLATE_POS
} from '../src/logic/constants.ts'
import type { FightState, Phase, Vec3 } from '../src/logic/types.ts'
import { input, run, types } from './helpers.ts'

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
const hits = (ev: { type: string }[]) => ev.filter((e) => e.type === 'PlayerHit').length

test('(2) HUD phase label follows every phase', () => {
  const want: Record<Phase, string> = {
    idle: 'PHASE 1',
    intro: 'PHASE 1',
    p1: 'PHASE 1',
    transform: 'RISING',
    p2: 'PHASE 2',
    final: 'LAST STAND',
    overload: 'OVERLOAD',
    collapse: 'FALLING',
    victory: 'DOWN'
  }
  for (const [phase, label] of Object.entries(want)) assert.equal(phaseLabel(phase as Phase), label)
})

test('(3) reaching the torso top sets the shoulder checkpoint before any vent', () => {
  const top = CHECKPOINT_POS.shoulder
  assert.ok(inBox(top, SHOULDER_ZONE))
  const r = step(p2(), at(top), 16)
  assert.equal(r.state.checkpoint, 'shoulder')
  assert.deepEqual(
    r.events.filter((e) => e.type === 'CheckpointReached'),
    [{ type: 'CheckpointReached', checkpoint: 'shoulder' }]
  )
  // Mid-climb (helix step 9, y ~6) is not the shoulder.
  assert.equal(step(p2(), at({ x: 18, y: 6.5, z: 24 }), 16).state.checkpoint, 'foot')
  // Vent plates count as the shoulder too.
  for (const p of VENT_PLATE_POS) assert.ok(inBox(p, SHOULDER_ZONE))
})

test('(3) steam is telegraphed before it turns on', () => {
  const pos = at(CHECKPOINT_POS.foot)
  let r = run(p2(), pos, STEAM_OFF_MS - STEAM_TELEGRAPH_MS - 100)
  assert.ok(!types(r.events).includes('SteamTelegraph'))
  r = run(r.state, pos, 100)
  assert.deepEqual(
    types(r.events).filter((t) => t.startsWith('Steam')),
    ['SteamTelegraph']
  )
  r = run(r.state, pos, STEAM_TELEGRAPH_MS)
  assert.deepEqual(
    types(r.events).filter((t) => t.startsWith('Steam')),
    ['SteamOn']
  )
  // Next cycle telegraphs again, once.
  r = run(r.state, pos, STEAM_ON_MS + STEAM_OFF_MS)
  assert.equal(types(r.events).filter((t) => t === 'SteamTelegraph').length, 1)
})

test('(3) one steam burst costs at most one heart', () => {
  const plate = at(VENT_PLATE_POS[0])
  assert.ok(STEAM_ON_MS > INVULN_MS) // the old bug: invuln alone allowed a second hit per burst
  const r = run(p2({ steamOn: true, steamCycleMs: STEAM_OFF_MS, checkpoint: 'shoulder' }), plate, STEAM_ON_MS - 100)
  assert.equal(hits(r.events), 1)
  assert.equal(r.state.hearts, 2)
  // The next burst can hit again.
  const next = run(r.state, plate, 100 + STEAM_OFF_MS + 100)
  assert.equal(hits(next.events), 1)
})

test('(3) vent charges only on its plate, not from the torso edge', () => {
  const god = { invulnMs: Number.POSITIVE_INFINITY }
  const edge = { x: 24, y: 17, z: 29.6 } // back deck between the two vents, outside both steam zones
  assert.ok(!inBox(edge, STEAM_ZONES[0]))
  let r = run(p2(god), at(edge, { holdingE: true }), VENT_CHARGE_MS)
  assert.equal(r.state.vents[0].progress, 0)
  r = run(p2(god), at(VENT_PLATE_POS[0], { holdingE: true }), VENT_CHARGE_MS)
  assert.equal(r.state.vents[0].broken, true)
})

test('shoulder checkpoint is outside the arm sweep and steam, on the shoulder pad', () => {
  const c = CHECKPOINT_POS.shoulder
  assert.ok(!inBox(c, ARM_ZONE))
  for (const z of STEAM_ZONES) assert.ok(!inBox(c, z))
  assert.ok(inBox(c, SHOULDER_ZONE))
  // Right shoulder pad (rig shoulderCheckpoint (-6, 15.6, 1.8) -> world (30, 15.6, 23.2)), feet just above its top.
  assert.ok(Math.abs(c.x - 30) <= 1.8 && Math.abs(c.z - 23.2) <= 1.8 && c.y > 15.6 && c.y < 16.2)
})

test('(5) arena checkpoint is inside the arena and outside every pylon range', () => {
  const a = CHECKPOINT_POS.arena
  assert.ok(dist2d(a, ARENA_CENTER) < ARENA_RADIUS_M)
  for (const p of PYLON_LAYOUTS.flat()) assert.ok(dist2d(a, p) > PYLON_RANGE_M, `too close to pylon at ${p.x},${p.z}`)
})

test('one fall to the floor costs one heart even if the teleport lags past invulnerability', () => {
  const floor = at({ x: 14, y: 0.1, z: 24 })
  // Death from the fall refills hearts; staying on the floor until the teleport lands must not hit again.
  let r = run(p2({ hearts: 1, checkpoint: 'shoulder' }), floor, INVULN_MS * 2.5)
  assert.equal(r.events.filter((e) => e.type === 'PlayerDied').length, 1)
  assert.equal(hits(r.events), 1)
  assert.equal(r.state.hearts, 3)
  assert.ok(r.events.filter((e) => e.type === 'Respawn').length >= 2) // keeps asking for the teleport
  // Back up the climb, then a new fall costs a heart again.
  r = step(r.state, at(CHECKPOINT_POS.shoulder), 16)
  r = run(r.state, floor, 100)
  assert.equal(hits(r.events), 1)
  assert.equal(r.state.hearts, 2)
})

test('HUD objective copy per state (plan Task 10)', () => {
  const C = () => ({ charge: 1, charged: true })
  const E = () => ({ charge: 0, charged: false })
  const s = (over: Partial<FightState>) => ({ ...initialState(), ...over })
  assert.equal(objectiveText(s({}), false), 'Walk through the gate')
  assert.equal(objectiveText(s({ phase: 'intro' }), true), '')
  assert.equal(objectiveText(s({ phase: 'p1', pylons: [C(), C(), E()] }), true), 'Charge the pylons  2/3')
  assert.equal(
    objectiveText(s({ phase: 'p1', shieldDownMs: 100 }), true),
    'Shoot the chest core before the shield returns'
  )
  assert.equal(objectiveText(s({ phase: 'p1' }), false), 'Get back in the arena')
  assert.equal(objectiveText(s({ phase: 'transform' }), true), 'Run to the glowing hand  Floor live in 12')
  const broken = [
    { progress: 1, broken: true },
    { progress: 0, broken: false }
  ]
  assert.equal(objectiveText(s({ phase: 'p2', vents: broken }), true), 'Break the back vents  1/2')
  assert.equal(objectiveText(s({ phase: 'p2' }), false), 'Get back in the arena')
  assert.equal(objectiveText(s({ phase: 'final' }), true), 'Shoot the head core while it is open')
  assert.equal(objectiveText(s({ phase: 'victory' }), true), '')
})

test('every boss line has its audio file and fits 4.5 s', async () => {
  const { existsSync } = await import('node:fs')
  const { LINES } = await import('../src/logic/lines.ts')
  for (const [id, l] of Object.entries(LINES)) {
    assert.ok(existsSync(`assets/audio/vo_${id}.ogg`), `missing vo_${id}.ogg`)
    assert.ok(l.ms <= 4500 && !/[!—]/.test(l.text), id)
  }
})

test('kneeling titan layout: safe start, plates and checkpoints line up', () => {
  // Foot checkpoint is on the safe floor circle; every vent plate is inside its own steam zone and the shoulder zone.
  assert.ok(dist2d(CHECKPOINT_POS.foot, FOOT_SAFE_POS) <= FOOT_SAFE_RADIUS_M)
  VENT_PLATE_POS.forEach((p, i) => {
    assert.ok(inBox(p, STEAM_ZONES[i]), `plate ${i} in its steam zone`)
    assert.ok(!inBox(p, STEAM_ZONES[1 - i]), `plate ${i} not in the other zone`)
    assert.ok(inBox(p, SHOULDER_ZONE))
  })
  // Pylons stay >= 4 m clear of the body footprint (11 m around the boss origin).
  for (const p of PYLON_LAYOUTS.flat()) assert.ok(dist2d(p, BOSS_ORIGIN) >= 11 + 3.4, `pylon at ${p.x},${p.z}`)
})

test('logic constants match the rig (world = (24 - x, y, 25 - z))', async () => {
  const { RIG_PARTS, RIG_CORES } = await import('../src/scene/rig.ts')
  const w = (p: number[]) => ({ x: BOSS_ORIGIN.x - p[0], y: p[1], z: BOSS_ORIGIN.z - p[2] })
  const near = (a: Vec3, b: Vec3, tol = 0.05) =>
    Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol && Math.abs(a.z - b.z) <= tol
  const torso = RIG_PARTS.torso.kneel.pos
  // Vent pads in boss.ts sit at torso kneel + (-+2.2, 8.23, -2.4); plates are 3 cm below the pad.
  ;[-2.2, 2.2].forEach((x, i) => {
    const pad = w([torso[0] + x, torso[1] + 8.2, torso[2] - 2.4])
    assert.ok(near(pad, VENT_PLATE_POS[i]), `vent ${i}`)
  })
  // Head core (head part has no kneel rotation) sits on the head; check it is above the shoulder pad.
  const head = RIG_PARTS.head.kneel.pos
  const core = w([
    head[0] + RIG_CORES.head.local[0],
    head[1] + RIG_CORES.head.local[1],
    head[2] + RIG_CORES.head.local[2]
  ])
  assert.ok(core.y > CHECKPOINT_POS.shoulder.y && dist2d(core, CHECKPOINT_POS.shoulder) < 40)
})
