import { AudioSource, engine, Entity, Transform } from '@dcl/sdk/ecs'

export type Sfx = 'hit' | 'charge' | 'shield_break' | 'steam' | 'victory' | 'rumble'

// Code-made files, see docs/assets.md.
const FILES: Record<Sfx, string> = {
  hit: 'assets/audio/sfx_hit.ogg',
  charge: 'assets/audio/sfx_charge.ogg',
  shield_break: 'assets/audio/sfx_shield_break.ogg',
  steam: 'assets/audio/sfx_steam.ogg',
  victory: 'assets/audio/sfx_victory.ogg',
  rumble: 'assets/audio/sfx_rumble.ogg'
}
const MUSIC = 'assets/audio/music_boss.ogg'

// One source per sound so overlapping cues do not cut each other off; all follow the camera.
const sources = new Map<Sfx, Entity>()
let musicEntity: Entity | null = null

function attached(): Entity {
  const e = engine.addEntity()
  Transform.create(e, { parent: engine.CameraEntity })
  return e
}

export function sfx(name: Sfx): void {
  let e = sources.get(name)
  if (e === undefined) {
    e = attached()
    sources.set(name, e)
  }
  AudioSource.playSound(e, FILES[name]) // docs/spikes.md (e): playback still to be confirmed by ear
}

export function music(on: boolean): void {
  if (musicEntity === null) musicEntity = attached()
  AudioSource.createOrReplace(musicEntity, { audioClipUrl: MUSIC, loop: true, playing: on, volume: 0.5, global: true })
}
