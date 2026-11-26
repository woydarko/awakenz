// Climb hazards on the titan's arm (Explorer review 2026-11-26 item 4): steam jets on the forearm ramp and a
// telegraphed left-hand slap on the ramp.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState, step } from '../src/logic/fight.ts'
import { dist2d, inBox } from '../src/logic/hazards.ts'
import {
  ARM_JET_ZONES,
  CHECKPOINT_POS,
  FOOT_SAFE_POS,
  JET_ON_MS,
  JET_PERIOD_MS,
  JET_TELEGRAPH_MS,
  SLAP_AT_MS,
  SLAP2_AT_MS,
  SLAP2_POS,
  SLAP_IMPACT_MS,
  SLAP_POS,
  SLAP_RADIUS_M,
  SLAP_TELEGRAPH_MS
} from '../src/logic/constants.ts'
import type { FightEvent, FightState, Vec3 } from '../src/logic/types.ts'
import { input, run } from './helpers.ts'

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
const at = (p: Vec3) => input({ playerPos: p })
const centre = (z: { min: Vec3; max: Vec3 }) => ({
  x: (z.min.x + z.max.x) / 2,
  y: z.min.y + 1,
  z: (z.min.z + z.max.z) / 2
})
function stepLog(s: FightState, pos: Vec3, ms: number, frame = 50) {
  const log: { t: number; e: FightEvent }[] = []
  for (let t = frame; t <= ms; t += frame) {
    const r = step(s, at(pos), frame)
    s = r.state
    for (const e of r.events) log.push({ t, e })
  }
  return { state: s, log }
}

test('each forearm jet: telegraph, then on for JET_ON_MS, every JET_PERIOD_MS', () => {
  const { log } = stepLog(p2({ invulnMs: Number.POSITIVE_INFINITY }), FOOT_SAFE_POS, JET_PERIOD_MS * 2 + 1500)
  for (const i of ARM_JET_ZONES.map((_, k) => k)) {
    const mine = log.filter((l) => 'index' in l.e && l.e.index === i && l.e.type.startsWith('Jet'))
    const tele = mine.filter((l) => l.e.type === 'JetTelegraph').map((l) => l.t)
    const on = mine.filter((l) => l.e.type === 'JetOn').map((l) => l.t)
    const off = mine.filter((l) => l.e.type === 'JetOff').map((l) => l.t)
    assert.equal(on.length, 2, `jet ${i} fires twice in two periods`)
    on.forEach((t, k) => {
      assert.ok(Math.abs(t - tele[k] - JET_TELEGRAPH_MS) <= 50, `jet ${i} telegraph lead`)
      assert.ok(Math.abs(off[k] - t - JET_ON_MS) <= 50, `jet ${i} on time`)
    })
  }
})

test('a jet hits a player standing in it while on, once per burst', () => {
  const { log } = stepLog(p2(), centre(ARM_JET_ZONES[0]), JET_PERIOD_MS * 2)
  assert.equal(log.filter((l) => l.e.type === 'PlayerHit').length, 2)
})

test('the slap is telegraphed and hits only near its spot during the impact', () => {
  const s = p2({ armCycleMs: SLAP_AT_MS - SLAP_TELEGRAPH_MS - 100 })
  const total = SLAP_TELEGRAPH_MS + 100 + SLAP_IMPACT_MS + 100
  const { log } = stepLog(s, SLAP_POS, total)
  const tele = log.find((l) => l.e.type === 'SlapTelegraph')
  const slap = log.find((l) => l.e.type === 'Slap')
  assert.ok(tele && slap)
  assert.ok(Math.abs(slap.t - tele.t - SLAP_TELEGRAPH_MS) <= 50)
  const hit = log.find((l) => l.e.type === 'PlayerHit')
  assert.ok(hit && hit.t >= slap.t && hit.t <= slap.t + SLAP_IMPACT_MS)
  const away = { ...SLAP_POS, x: SLAP_POS.x + SLAP_RADIUS_M + 1 }
  assert.ok(!stepLog(s, away, total).log.some((l) => l.e.type === 'PlayerHit'))
})

test('arm hazards never cover a checkpoint or the safe start', () => {
  for (const c of [CHECKPOINT_POS.foot, CHECKPOINT_POS.shoulder, FOOT_SAFE_POS]) {
    for (const z of ARM_JET_ZONES) assert.ok(!inBox(c, z))
    for (const p of [SLAP_POS, SLAP2_POS]) assert.ok(dist2d(c, p) > SLAP_RADIUS_M)
  }
})

test('arm hazards stop in the final phase', () => {
  const r = run({ ...p2(), phase: 'final' }, at(centre(ARM_JET_ZONES[0])), JET_PERIOD_MS * 2)
  assert.ok(!r.events.some((e) => e.type.startsWith('Jet') || e.type.startsWith('Slap') || e.type === 'PlayerHit'))
})

test('three jets (two on the forearm, one on the upper arm) and a second slap on the upper arm', () => {
  assert.equal(ARM_JET_ZONES.length, 3)
  // The upper-arm jet is above the elbow cap (y 11.2) and below the shoulder pad (15.6).
  assert.ok(ARM_JET_ZONES[2].min.y > 11 && ARM_JET_ZONES[2].min.y < 15.6)
  const s = p2({ armCycleMs: SLAP2_AT_MS - SLAP_TELEGRAPH_MS - 100 })
  const { log } = stepLog(s, SLAP2_POS, SLAP_TELEGRAPH_MS + 100 + SLAP_IMPACT_MS + 100)
  const slap = log.find((l) => l.e.type === 'Slap')
  assert.ok(slap && slap.e.type === 'Slap' && slap.e.at === SLAP2_POS)
  assert.ok(log.some((l) => l.e.type === 'PlayerHit'))
  // The two slaps and the deck sweep never overlap within one arm cycle (rest tween ~1.3 s after each slap).
  assert.ok(SLAP_AT_MS + 1300 < SLAP2_AT_MS - SLAP_TELEGRAPH_MS)
})
