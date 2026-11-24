import type { FightEvent, FightState, FrameInput, Vec3 } from '../src/logic/types.ts'
import { step } from '../src/logic/fight.ts'
import { CHECKPOINT_POS } from '../src/logic/constants.ts'

export function input(over: Partial<FrameInput> = {}): FrameInput {
  return {
    playerPos: CHECKPOINT_POS.arena,
    inArena: true,
    holdingE: false,
    clickedChestCore: false,
    clickedHeadCore: false,
    playAgain: false,
    ...over
  }
}

// Steps in frames of `frameMs` until `totalMs` has elapsed; collects every event.
export function run(
  s: FightState,
  inp: FrameInput,
  totalMs: number,
  frameMs = 100
): { state: FightState; events: FightEvent[] } {
  const events: FightEvent[] = []
  let left = totalMs
  while (left > 0) {
    const dt = Math.min(frameMs, left)
    const r = step(s, inp, dt)
    s = r.state
    events.push(...r.events)
    left -= dt
  }
  return { state: s, events }
}

export function types(events: FightEvent[]): string[] {
  return events.map((e) => e.type)
}

export function offset(p: Vec3, dx: number, dz = 0, y = p.y): Vec3 {
  return { x: p.x + dx, y, z: p.z + dz }
}
