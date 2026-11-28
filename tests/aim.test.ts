import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aimAssisted } from '../src/logic/aim.ts'

const dir = (yawDeg: number, pitchDeg: number) => {
  const y = (yawDeg * Math.PI) / 180
  const p = (pitchDeg * Math.PI) / 180
  return { x: Math.sin(y) * Math.cos(p), y: Math.sin(p), z: Math.cos(y) * Math.cos(p) }
}

test('aim assist: on target, near it, and at the camera clamp toward a higher core', () => {
  assert.ok(aimAssisted(dir(0, 30), dir(0, 30)))
  assert.ok(aimAssisted(dir(5, 25), dir(0, 32))) // a few degrees off counts
  assert.ok(!aimAssisted(dir(30, 30), dir(0, 30))) // wrong direction does not
  assert.ok(!aimAssisted(dir(0, -20), dir(0, 60))) // looking down at a high core does not
  assert.ok(aimAssisted(dir(0, 4), dir(0, 60))) // drone view, pinned at ~4 degrees up, core above: counts
  assert.ok(aimAssisted(dir(0, 53), dir(0, 75))) // pinned at the third-person clamp, core above: counts
  assert.ok(!aimAssisted(dir(0, 53), dir(0, 20))) // at the clamp but the core is below: no free hit
})
