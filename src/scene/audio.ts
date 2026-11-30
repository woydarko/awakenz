import { AudioSource, engine, Entity, Transform } from '@dcl/sdk/ecs'
import type { LineId } from '../logic/lines.ts'

// ElevenLabs files, see docs/assets.md.
export type Sfx =
  | 'hit'
  | 'boss_hit'
  | 'charge'
  | 'shield_break'
  | 'steam_warn'
  | 'steam'
  | 'rumble'
  | 'arm_sweep'
  | 'vent_break'
  | 'victory'
  | 'transform'
  | 'laser'
  | 'arc_hit'
  | 'explosion'
  | 'charge_up'
  | 'beam_fire'
const MUSIC = 'assets/audio/music_boss.ogg'

// One source per sound so overlapping cues do not cut each other off. Global (non-spatial): a source parented to
// the camera stays where it was created in the Explorer (measured 2026-11-28), so spatial cues faded with distance.
const sources = new Map<string, Entity>()
let musicEntity: Entity | null = null

function attached(): Entity {
  const e = engine.addEntity()
  Transform.create(e, { parent: engine.CameraEntity })
  return e
}

function play(key: string, file: string): void {
  let e = sources.get(key)
  if (e === undefined) {
    e = attached()
    AudioSource.create(e, { audioClipUrl: file, playing: false, global: true })
    sources.set(key, e)
  }
  AudioSource.playSound(e, file)
}

export function sfx(name: Sfx): void {
  play(name, `assets/audio/sfx_${name}.ogg`)
}

// One voice channel: a new line replaces the one playing.
export function voice(id: LineId): void {
  play('voice', `assets/audio/vo_${id}.ogg`)
}

export function music(on: boolean): void {
  if (musicEntity === null) musicEntity = attached()
  AudioSource.createOrReplace(musicEntity, { audioClipUrl: MUSIC, loop: true, playing: on, volume: 0.3, global: true })
}
