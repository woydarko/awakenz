import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BOSS_MAX_HP } from '../src/logic/constants.ts'

test('constants load under node type stripping', () => {
  assert.equal(BOSS_MAX_HP, 4)
})
